// Prints the secrets you need for .env: push keys and a session secret.
import crypto from 'node:crypto';
import { generateVapid } from '../lib/push.js';

const v = generateVapid();
console.log('# Paste these into your .env (or your host\'s environment settings).');
console.log('# Pick your own ACCESS_KEY: it is your passcode (6+ characters).\n');
console.log(`VAPID_PUBLIC_KEY=${v.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${v.privateKey}`);
console.log(`SESSION_SECRET=${crypto.randomBytes(24).toString('base64url')}`);
