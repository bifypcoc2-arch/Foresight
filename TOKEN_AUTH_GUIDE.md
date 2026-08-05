# Foresight - Token Authentication Guide

## 🔐 Secure Access with Token Authentication

Foresight now supports token-based authentication to control who can access your radar. Only users with valid tokens can login and view the data.

---

## 🚀 Quick Start

### For the Host (You):

1. **Setup tokens:**
   ```bash
   manage-tokens.bat
   ```
   Choose [1] to generate a new token for each friend.

2. **Launch with authentication:**
   ```bash
   launch-foresight-secure.bat
   ```

3. **Share tokens with friends:**
   - Give each friend their unique token
   - They visit: `http://YOUR_IP:3000`
   - They enter the token to login

### For Friends (Viewers):

1. Open browser
2. Go to: `http://HOST_IP:3000`
3. Enter the token the host gave you
4. Click "Login"
5. View the radar!

---

## 📋 Token Management

### Generate New Token

```bash
manage-tokens.bat
```

Choose option **[1] Generate new token**

```
Enter username for this token: john
```

Output:
```
✅ Token generated successfully!

========================================
Username: john
Token:    a7f3e9c2b4d8f1a6e5c3b9d2f8a4e1c7...
========================================

Share this token with your friend.
They will need it to login to Foresight.

Login URL: http://YOUR_IP:3000
```

### List All Tokens

```bash
manage-tokens.bat
```

Choose option **[2] List all tokens**

Shows all active tokens with:
- Username
- Full token
- Creation date
- Last used timestamp

### Delete a Token

```bash
manage-tokens.bat
```

Choose option **[3] Delete a token**

Enter either the token or username to delete.

### Clear All Tokens

```bash
manage-tokens.bat
```

Choose option **[4] Clear all tokens**

**Warning:** This deletes ALL tokens. Use with caution!

---

## 🔧 How It Works

### Token Structure

Each token is:
- **64 characters long** (hexadecimal)
- **Cryptographically secure** (generated using crypto.randomBytes)
- **Unique per user**
- **Stored in** `webapp/tokens.json`

### Token File Format

`webapp/tokens.json`:
```json
[
  {
    "username": "john",
    "token": "a7f3e9c2b4d8f1a6e5c3b9d2f8a4e1c7...",
    "created": "2026-06-05T12:00:00.000Z",
    "lastUsed": "2026-06-05T14:30:00.000Z"
  },
  {
    "username": "mike",
    "token": "b8e4d1f3c5a9e2b7d6f4c1a8e3d9b5f2...",
    "created": "2026-06-05T12:05:00.000Z",
    "lastUsed": null
  }
]
```

### Authentication Flow

1. **User visits site** → Redirected to `/login`
2. **Enters token** → POST to `/auth`
3. **Server validates** → Checks `tokens.json`
4. **If valid** → Cookie set, redirect to radar
5. **If invalid** → Error message, stay on login

### Cookie Settings

- **Name:** `foresight_token`
- **Duration:** 7 days
- **HttpOnly:** Yes (secure against XSS)
- **SameSite:** Lax

---

## 🌐 Network Sharing with Tokens

### Local Network (Same WiFi)

1. Run `setup-network-sharing.bat` → Choose [1] Local Network
2. Run `manage-tokens.bat` → Generate tokens
3. Run `launch-foresight-secure.bat`
4. Share: `http://YOUR_LOCAL_IP:3000` + token

### Internet Sharing

1. Run `setup-network-sharing.bat` → Choose [2] Internet
2. Configure port forwarding (ports 3000, 22006)
3. Run `manage-tokens.bat` → Generate tokens
4. Run `launch-foresight-secure.bat`
5. Share: `http://YOUR_PUBLIC_IP:3000` + token

---

## 🔐 Security Features

### Built-in Protections:

✅ **Token-based authentication** - No passwords to remember  
✅ **Secure random tokens** - Cryptographically generated  
✅ **HttpOnly cookies** - Protected from JavaScript access  
✅ **WebSocket authentication** - Tokens verified on WS connections  
✅ **Last used tracking** - Monitor token activity  
✅ **Easy revocation** - Delete tokens instantly  

### Best Practices:

1. **Generate unique tokens per friend**
   - Easy to track who's accessing
   - Easy to revoke individual access

2. **Delete tokens when done**
   - After gaming session, clean up unused tokens
   - Prevents unauthorized future access

3. **Monitor last used timestamps**
   - Check if tokens are being used suspiciously
   - Detect unauthorized sharing

4. **Use strong network security**
   - Firewall rules for extra protection
   - VPN for internet sharing

5. **Rotate tokens periodically**
   - Delete old tokens
   - Generate fresh ones for regular users

---

## 🚨 Security Considerations

### ⚠️ Important:

**Tokens are like passwords:**
- Don't share publicly
- Don't post on social media
- Only give to trusted friends
- Treat as sensitive information

**Anyone with a valid token can:**
- View your radar data
- See all game information
- Access as long as token is valid

**To prevent abuse:**
- Only share with people you trust
- Delete tokens after sessions
- Monitor "last used" timestamps
- Use local network instead of internet when possible

---

## 🔄 Comparison: With vs Without Auth

| Feature | Without Auth | With Token Auth |
|---------|--------------|-----------------|
| **Security** | ❌ Anyone can access | ✅ Only token holders |
| **Access Control** | ❌ None | ✅ Full control |
| **User Tracking** | ❌ Anonymous | ✅ Username + timestamps |
| **Easy Revocation** | ❌ Must change IP | ✅ Delete token instantly |
| **Friend Management** | ❌ All or nothing | ✅ Per-friend control |

---

## 📱 Mobile Login

Tokens work on mobile devices too:

1. Friend opens browser on phone
2. Goes to: `http://YOUR_IP:3000`
3. Enters token (can paste from message)
4. Browses radar from phone!

---

## 🛠️ Troubleshooting

### "Invalid token" error

- ✅ Check token was copied correctly (64 characters)
- ✅ Verify token exists: run `manage-tokens.bat` → [2] List
- ✅ Token may have been deleted by host

### Token works but WebSocket fails

- ✅ Port 22006 must be open/forwarded
- ✅ Check usermode.exe is running
- ✅ Verify config.json settings

### Cookie issues

- ✅ Enable cookies in browser
- ✅ Don't use incognito/private mode (cookies won't persist)
- ✅ Clear browser cache if issues persist

### "tokens.json" missing

- ✅ Run `manage-tokens.bat` once to create it
- ✅ Will be created automatically on first launch

---

## 🔓 Disabling Authentication

If you want to disable token authentication:

**Option 1:** Use the old launcher
```bash
launch-foresight-portable.bat
```
(No authentication)

**Option 2:** Use the secure launcher without tokens
```bash
launch-foresight-secure.bat
```
(Will warn but still work on localhost)

---

## 🎯 Advanced: Manual Token Management

### Direct File Editing

You can manually edit `webapp/tokens.json`:

```json
[
  {
    "username": "newuser",
    "token": "YOUR_64_CHAR_TOKEN_HERE",
    "created": "2026-06-05T12:00:00.000Z",
    "lastUsed": null
  }
]
```

### Node.js CLI

```bash
node webapp/scripts/generate-token.js add username
node webapp/scripts/generate-token.js list
node webapp/scripts/generate-token.js delete username
node webapp/scripts/generate-token.js clear
```

---

## 📊 Monitoring Access

Check who's using your radar:

```bash
manage-tokens.bat → [2] List all tokens
```

Look at **Last Used** column:
- `Never` - Token hasn't been used yet
- `2026-06-05 14:30` - Last access time

---

*For more info, see NETWORK_SHARING.md and README.md*
