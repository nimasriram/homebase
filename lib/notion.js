// Notion two-way task sync. Works with the 2025-09-03 API (data sources) and
// falls back to the older database endpoints when the database has none.
import { priorityRank } from '../public/js/shared/tasks.js';

export function detectSchema(props, overrides = {}) {
  const entries = Object.entries(props || {});
  const find = (type, re, avoid = []) => {
    const ofType = entries.filter(([k, v]) => v.type === type && !avoid.includes(k));
    return (re && ofType.find(([k]) => re.test(k))?.[0]) || ofType[0]?.[0] || null;
  };
  const named = (n) => (n && props?.[n] ? n : null);

  const name = named(overrides.name) || find('title');
  const done = named(overrides.done) || find('checkbox', /done|complete|finished/i);
  const due = named(overrides.due) || find('date', /due|deadline/i);
  let priority = named(overrides.priority);
  if (!priority) {
    priority = entries.find(([k, v]) => /priorit|importance|urgency/i.test(k) && ['select', 'status', 'multi_select'].includes(v.type))?.[0] || null;
  }
  let category = named(overrides.category);
  if (!category) {
    category = entries.find(([k, v]) => v.type === 'select' && k !== priority && /categor|area|kind|^type$/i.test(k))?.[0] || null;
  }
  const opts = (p) => (p ? (props[p][props[p].type]?.options || []).map((o) => o.name) : []);
  return {
    name, done, due,
    priority: priority ? { prop: priority, type: props[priority].type, options: opts(priority) } : null,
    category: category ? { prop: category, type: props[category].type, options: opts(category) } : null,
  };
}

export function createNotion(cfg, fetchFn = fetch) {
  let src = null;
  let schema = null;
  let cache = { at: 0, tasks: null };

  async function api(method, path, body) {
    const res = await fetchFn(cfg.apiBase + path, {
      method,
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        'Notion-Version': cfg.version,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = {};
    try { json = JSON.parse(text); } catch { /* not json */ }
    if (!res.ok) {
      const err = new Error(json.message || `Notion returned ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return json;
  }

  async function resolve() {
    if (schema) return;
    let props;
    if (cfg.dataSourceId) {
      src = { mode: 'ds', id: cfg.dataSourceId };
      props = (await api('GET', `/v1/data_sources/${src.id}`)).properties;
    } else {
      let db = null;
      try {
        db = await api('GET', `/v1/databases/${cfg.databaseId}`);
      } catch (e) {
        if (e.status !== 404 && e.status !== 400) throw e;
      }
      if (db && Array.isArray(db.data_sources) && db.data_sources.length) {
        src = { mode: 'ds', id: db.data_sources[0].id };
        props = (await api('GET', `/v1/data_sources/${src.id}`)).properties;
      } else if (db && db.properties) {
        src = { mode: 'db', id: cfg.databaseId };
        props = db.properties;
      } else {
        // The id might itself be a data source id.
        src = { mode: 'ds', id: cfg.databaseId };
        props = (await api('GET', `/v1/data_sources/${src.id}`)).properties;
      }
    }
    schema = detectSchema(props, cfg.props);
    if (!schema.name || !schema.done) {
      schema = null;
      throw new Error('Could not find a title property and a checkbox property in that Notion database.');
    }
  }

  function toTask(page) {
    const p = page.properties || {};
    const g = (n) => (n ? p[n] : null);
    const priName = schema.priority ? (g(schema.priority.prop)?.[schema.priority.type]?.name ?? null) : null;
    const cat = schema.category ? (g(schema.category.prop)?.select?.name ?? null) : null;
    return {
      id: page.id,
      name: (g(schema.name)?.title || []).map((t) => t.plain_text).join('') || 'Untitled',
      done: !!g(schema.done)?.checkbox,
      due: schema.due ? (g(schema.due)?.date?.start ?? null) : null,
      priority: priName,
      priorityRank: priorityRank(priName, schema.priority?.options),
      category: cat ? cat.toLowerCase() : null,
      url: page.url || null,
    };
  }

  async function listTasks({ force = false } = {}) {
    if (!force && cache.tasks && Date.now() - cache.at < 15000) return cache.tasks;
    await resolve();
    const path = src.mode === 'ds' ? `/v1/data_sources/${src.id}/query` : `/v1/databases/${src.id}/query`;
    const tasks = [];
    let cursor;
    for (let i = 0; i < 5; i++) {
      const body = { page_size: 100, filter: { property: schema.done, checkbox: { equals: false } } };
      if (schema.due) body.sorts = [{ property: schema.due, direction: 'ascending' }];
      if (cursor) body.start_cursor = cursor;
      const r = await api('POST', path, body);
      tasks.push(...r.results.map(toTask));
      if (!r.has_more) break;
      cursor = r.next_cursor;
    }
    cache = { at: Date.now(), tasks };
    return tasks;
  }

  function buildProps(patch, creating) {
    const props = {};
    if (patch.name !== undefined) props[schema.name] = { title: [{ text: { content: String(patch.name).slice(0, 1900) } }] };
    if (patch.done !== undefined) props[schema.done] = { checkbox: !!patch.done };
    if (creating && patch.done === undefined) props[schema.done] = { checkbox: false };
    if (patch.due !== undefined && schema.due) props[schema.due] = { date: patch.due ? { start: patch.due } : null };
    if (patch.priority && schema.priority) {
      const match = schema.priority.options.find((o) => o.toLowerCase() === String(patch.priority).toLowerCase());
      if (match) props[schema.priority.prop] = schema.priority.type === 'status' ? { status: { name: match } } : { select: { name: match } };
    }
    if (patch.category && schema.category) {
      const match = schema.category.options.find((o) => o.toLowerCase() === String(patch.category).toLowerCase());
      if (match) props[schema.category.prop] = { select: { name: match } };
    }
    return props;
  }

  async function createTask(input) {
    await resolve();
    const parent = src.mode === 'ds' ? { type: 'data_source_id', data_source_id: src.id } : { database_id: src.id };
    const page = await api('POST', '/v1/pages', { parent, properties: buildProps(input, true) });
    cache.at = 0;
    return toTask(page);
  }

  async function updateTask(id, patch) {
    await resolve();
    const page = await api('PATCH', `/v1/pages/${id}`, { properties: buildProps(patch, false) });
    cache.at = 0;
    return toTask(page);
  }

  async function getSchema() {
    await resolve();
    return {
      priorities: schema.priority?.options || [],
      categories: schema.category?.options || [],
      hasCategory: !!schema.category,
    };
  }

  return { listTasks, createTask, updateTask, getSchema };
}
