import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TOKENS_FILE = path.join(__dirname, '..', 'tokens.json');

// Ensure tokens file exists
if (!fs.existsSync(TOKENS_FILE)) {
    fs.writeFileSync(TOKENS_FILE, JSON.stringify([], null, 2));
}

function loadTokens() {
    try {
        const data = fs.readFileSync(TOKENS_FILE, 'utf8');
        return JSON.parse(data);
    } catch (error) {
        return [];
    }
}

function saveTokens(tokens) {
    fs.writeFileSync(TOKENS_FILE, JSON.stringify(tokens, null, 2));
}

function generateToken() {
    return crypto.randomBytes(32).toString('hex');
}

function addToken(username) {
    const tokens = loadTokens();

    // Check if username already exists
    const existing = tokens.find(t => t.username === username);
    if (existing) {
        console.log(`❌ Username "${username}" already exists!`);
        console.log(`   Existing token: ${existing.token}`);
        return;
    }

    const token = generateToken();
    const newToken = {
        username: username,
        token: token,
        created: new Date().toISOString(),
        lastUsed: null
    };

    tokens.push(newToken);
    saveTokens(tokens);

    console.log('✅ Token generated successfully!');
    console.log('');
    console.log('========================================');
    console.log(`Username: ${username}`);
    console.log(`Token:    ${token}`);
    console.log('========================================');
    console.log('');
    console.log('Share this token with your friend.');
    console.log('They will need it to login to Foresight.');
    console.log('');
    console.log('Login URL: http://YOUR_IP:3000');
}

function listTokens() {
    const tokens = loadTokens();

    if (tokens.length === 0) {
        console.log('📝 No tokens generated yet.');
        console.log('   Use option [1] to generate a new token.');
        return;
    }

    console.log(`Found ${tokens.length} token(s):\n`);

    tokens.forEach((t, index) => {
        console.log(`[${index + 1}] ${t.username}`);
        console.log(`    Token:      ${t.token}`);
        console.log(`    Created:    ${new Date(t.created).toLocaleString()}`);
        console.log(`    Last Used:  ${t.lastUsed ? new Date(t.lastUsed).toLocaleString() : 'Never'}`);
        console.log('');
    });
}

function deleteToken(identifier) {
    const tokens = loadTokens();

    // Find by token or username
    const index = tokens.findIndex(t =>
        t.token === identifier || t.username === identifier
    );

    if (index === -1) {
        console.log(`❌ Token/username "${identifier}" not found!`);
        return;
    }

    const deleted = tokens.splice(index, 1)[0];
    saveTokens(tokens);

    console.log(`✅ Deleted token for: ${deleted.username}`);
}

function clearTokens() {
    saveTokens([]);
    console.log('✅ All tokens cleared!');
}

function validateToken(token) {
    const tokens = loadTokens();
    const found = tokens.find(t => t.token === token);

    if (found) {
        // Update last used time
        found.lastUsed = new Date().toISOString();
        saveTokens(tokens);
        return { valid: true, username: found.username };
    }

    return { valid: false };
}

// CLI
const command = process.argv[2];
const arg = process.argv[3];

switch (command) {
    case 'add':
        if (!arg) {
            console.log('❌ Username required!');
            console.log('Usage: node generate-token.js add <username>');
            process.exit(1);
        }
        addToken(arg);
        break;

    case 'list':
        listTokens();
        break;

    case 'delete':
        if (!arg) {
            console.log('❌ Token/username required!');
            console.log('Usage: node generate-token.js delete <token|username>');
            process.exit(1);
        }
        deleteToken(arg);
        break;

    case 'clear':
        clearTokens();
        break;

    case 'validate':
        if (!arg) {
            console.log('❌ Token required!');
            process.exit(1);
        }
        const result = validateToken(arg);
        console.log(JSON.stringify(result));
        break;

    default:
        console.log('Usage:');
        console.log('  node generate-token.js add <username>');
        console.log('  node generate-token.js list');
        console.log('  node generate-token.js delete <token|username>');
        console.log('  node generate-token.js clear');
        console.log('  node generate-token.js validate <token>');
}

export { validateToken, loadTokens };
