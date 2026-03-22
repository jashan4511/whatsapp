const { Client, LocalAuth, MessageMedia } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const express = require('express');
const multer = require('multer');
const cors = require('cors');
const fs = require('fs');

const app = express();
const upload = multer({ dest: 'uploads/' }); // Temporary folder for gallery files

app.use(cors());
app.use(express.json());

const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: { headless: true, args: ['--no-sandbox'] }
});

client.on('qr', qr => qrcode.generate(qr, { small: true }));
client.on('ready', () => console.log('API Bridge is Ready!'));

// --- API ROUTES FOR FLUTTER ---

// 1. Get all groups (For the Director to see in the app)
app.get('/groups', async (req, res) => {
    try {
        const chats = await client.getChats();
        const groups = chats.filter(chat => chat.isGroup).map(g => ({
            id: g.id._serialized,
            name: g.name
        }));
        res.json(groups);
    } catch (error) {
        res.status(500).json({ error: "Failed to fetch groups" });
    }
});

// 2. The Professional Broadcast Endpoint
// Handles Text + Gallery Media (Image/Video/Audio)
app.post('/broadcast', upload.single('file'), async (req, res) => {
    const { groupIds, message } = req.body;
    const parsedIds = JSON.parse(groupIds);
    const file = req.file;

    // Send immediate response so the App doesn't "hang"
    res.json({ status: 'Processing', message: `Sending to ${parsedIds.length} groups...` });

    // Background process to send messages
    for (const id of parsedIds) {
        try {
            if (file) {
                // If there is an image/video from gallery
                const media = MessageMedia.fromFilePath(file.path);
                await client.sendMessage(id, media, { caption: message });
            } else {
                // Just text
                await client.sendMessage(id, message);
            }
            console.log(`Successfully sent to: ${id}`);

            // BOSS MOVE: Human-like delay (Random 5-10 seconds) to prevent BAN
            await new Promise(r => setTimeout(r, Math.floor(Math.random() * 5000) + 5000));
        } catch (err) {
            console.error(`Failed to send to ${id}:`, err.message);
        }
    }

    // Clean up temporary file after sending
    if (file) fs.unlinkSync(file.path);
});

client.initialize();
app.listen(3000, () => console.log('University Engine running on Port 3000'));