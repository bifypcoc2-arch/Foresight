# Foresight - Network Sharing Guide

## 🌐 Sharing Foresight with Friends

Foresight can be shared over your local network or the internet, allowing friends to view the radar from their own devices.

---

## 📋 Quick Setup

Run `setup-network-sharing.bat` and follow the wizard. It will:
- Auto-detect your IPs
- Configure usermode and webapp
- Give you the URL to share

---

## 🏠 Option 1: Local Network Sharing (Easy)

**Best for:** Friends on the same WiFi/LAN

### Setup Steps:

1. Run `setup-network-sharing.bat`
2. Choose option **[1] Local Network Only**
3. Share the URL it gives you (e.g., `http://192.168.1.100:3000`)

### Requirements:
- ✅ You and your friends on same WiFi/network
- ✅ No router configuration needed
- ✅ No security risks

### Your friends need to:
1. Connect to same WiFi as you
2. Open browser
3. Go to: `http://YOUR_LOCAL_IP:3000`

---

## 🌍 Option 2: Internet Sharing (Advanced)

**Best for:** Friends anywhere in the world

### Setup Steps:

1. Run `setup-network-sharing.bat`
2. Choose option **[2] Internet Sharing**
3. Configure port forwarding in your router (see below)
4. Share the URL: `http://YOUR_PUBLIC_IP:3000`

### Router Configuration (Port Forwarding):

#### What to forward:
- **Port 3000** - Web interface (HTTP)
- **Port 22006** - Game data (WebSocket)

#### Step-by-step:

1. **Find your router IP:**
   ```
   Open CMD and type: ipconfig
   Look for "Default Gateway" (usually 192.168.1.1)
   ```

2. **Access router admin panel:**
   - Open browser: `http://192.168.1.1` (or your gateway IP)
   - Login (check router sticker or manual)

3. **Find Port Forwarding section:**
   - May be under: Advanced / NAT / Virtual Server / Port Forwarding

4. **Add two forwarding rules:**

   | Service Name | External Port | Internal Port | Internal IP | Protocol |
   |--------------|---------------|---------------|-------------|----------|
   | Foresight-Web | 3000         | 3000          | YOUR_LOCAL_IP | TCP    |
   | Foresight-WS  | 22006        | 22006         | YOUR_LOCAL_IP | TCP    |

5. **Save and reboot router if needed**

6. **Test it:**
   - Visit: `http://YOUR_PUBLIC_IP:3000`
   - Share with friends!

#### Common Router Brands:

**TP-Link:**
- Advanced → NAT Forwarding → Virtual Servers

**Netgear:**
- Advanced → Advanced Setup → Port Forwarding/Port Triggering

**Asus:**
- WAN → Virtual Server/Port Forwarding

**Linksys:**
- Security → Apps and Gaming → Single Port Forwarding

---

## 🔧 Manual Configuration

If the setup script doesn't work, configure manually:

### 1. Create `usermode\release\config.json`:

**For Local Network:**
```json
{
    "m_use_localhost": false,
    "m_local_ip": "192.168.1.100",
    "m_public_ip": "0.0.0.0",
    "debug": false
}
```

**For Internet:**
```json
{
    "m_use_localhost": false,
    "m_local_ip": "192.168.1.100",
    "m_public_ip": "YOUR_PUBLIC_IP",
    "debug": false
}
```

### 2. Find your IPs:

**Local IP:**
```cmd
ipconfig
Look for: IPv4 Address
```

**Public IP:**
Visit: https://whatismyip.com

---

## 🔐 Security Considerations

### ⚠️ Important:

- **Only share with trusted friends** - They will see your game data
- **Close ports when done** - Disable port forwarding after playing
- **Use strong router password** - Prevent unauthorized access
- **Consider VPN** - For added security with internet sharing

### Optional Security Enhancements:

1. **Firewall Rules:**
   - Allow only specific friend IPs
   - Block unknown connections

2. **VPN Solution:**
   - Use Hamachi/ZeroTier instead of port forwarding
   - More secure, no router config needed

3. **Password Protection:**
   - Add authentication to web interface (requires code modification)

---

## 🧪 Testing Your Setup

### Local Network Test:

1. On host PC: Open `http://localhost:3000`
2. On friend's PC (same network): Open `http://YOUR_LOCAL_IP:3000`
3. Both should see the same radar

### Internet Test:

1. On host PC: Visit `http://YOUR_PUBLIC_IP:3000`
2. If it works, your port forwarding is correct
3. Share URL with friends

### Troubleshooting:

**Friends can't connect?**
- ✅ Check firewall (allow ports 3000, 22006)
- ✅ Verify port forwarding is enabled
- ✅ Confirm Foresight is running
- ✅ Try disabling Windows Firewall temporarily (for testing)

**WebSocket connection failed?**
- ✅ Port 22006 must be forwarded
- ✅ Check usermode.exe is running
- ✅ Look at browser console (F12) for errors

**Slow/laggy?**
- ✅ Check your upload speed (needs ~1 Mbps)
- ✅ Reduce number of connected viewers
- ✅ Use wired Ethernet instead of WiFi

---

## 📱 Mobile Access

Yes! Friends can access from phones/tablets:

1. Open mobile browser (Chrome/Safari)
2. Go to: `http://YOUR_IP:3000`
3. Works the same as desktop

---

## 🔄 Switching Back to Localhost

To disable sharing:

1. Run `setup-network-sharing.bat`
2. Or manually set in `config.json`:
   ```json
   {
       "m_use_localhost": true,
       ...
   }
   ```

---

## ❓ FAQ

**Q: Do friends need to install anything?**
A: No! Just a web browser.

**Q: How many people can watch?**
A: Tested up to 10 viewers. More may slow down.

**Q: Does it work with CS2 running?**
A: Yes, that's the whole point!

**Q: Will Valve detect this?**
A: This is memory reading - HIGH DETECTION RISK. Only use for educational purposes on non-official servers.

**Q: Can I use this on mobile hotspot?**
A: Yes, but mobile carriers often block incoming connections. Local network works better.

---

*For more help, check the main README.md or create an issue on GitHub.*
