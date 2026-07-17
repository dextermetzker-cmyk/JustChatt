const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const db = require('./db');
const { hashPassword, verifyPassword, generateToken, verifyToken } = require('./auth');

const app = express();
app.use(cors());
app.use(express.json());

const frontendDist = path.join(__dirname, '../frontend/dist');
app.use(express.static(frontendDist));

const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*", 
        methods: ["GET", "POST"]
    }
});

app.post('/register', async (req, res) => {
    const { username, password, public_key } = req.body;
    try {
        const hashedPassword = await hashPassword(password);
        const result = await db.query(
            `INSERT INTO users (username, password_hash, public_key) VALUES ($1, $2, $3) RETURNING id`, 
            [username, hashedPassword, public_key]
        );
        res.json({ success: true, userId: result.rows[0].id });
    } catch (error) {
        res.status(400).json({ error: 'Username already exists or invalid data' });
    }
});

app.post('/login', async (req, res) => {
    const { username, password } = req.body;
    try {
        const result = await db.query(`SELECT * FROM users WHERE username = $1`, [username]);
        const user = result.rows[0];
        
        if (!user) {
            return res.status(401).json({ error: 'Invalid username or password' });
        }
        
        const isValid = await verifyPassword(password, user.password_hash);
        if (!isValid) {
            return res.status(401).json({ error: 'Invalid username or password' });
        }
        
        const token = generateToken(user);
        res.json({ token, userId: user.id, username: user.username, public_key: user.public_key });
    } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.get('/friends', async (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    const user = verifyToken(token);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    try {
        const result = await db.query(`
            SELECT u.id, u.username, u.public_key, fr.status, fr.requester_id, fr.receiver_id, fr.id as request_id
            FROM friend_requests fr
            JOIN users u ON (u.id = fr.requester_id OR u.id = fr.receiver_id)
            WHERE (fr.requester_id = $1 OR fr.receiver_id = $2) AND u.id != $3
        `, [user.id, user.id, user.id]);
        res.json(result.rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/users/search', async (req, res) => {
    const q = req.query.q;
    const token = req.headers.authorization?.split(' ')[1];
    const user = verifyToken(token);
    if (!user || !q) return res.status(400).json({ error: 'Bad request' });

    try {
        const result = await db.query(
            `SELECT id, username, public_key FROM users WHERE username LIKE $1 AND id != $2 LIMIT 10`, 
            [`%${q}%`, user.id]
        );
        res.json(result.rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/friends/request', async (req, res) => {
    const { receiver_id } = req.body;
    const token = req.headers.authorization?.split(' ')[1];
    const user = verifyToken(token);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    try {
        const result = await db.query(
            `INSERT INTO friend_requests (requester_id, receiver_id, status) VALUES ($1, $2, 'pending') RETURNING id`, 
            [user.id, receiver_id]
        );
        
        io.to(`user_${receiver_id}`).emit('friend_request', { 
            id: result.rows[0].id, requester_id: user.id, username: user.username 
        });
        
        res.json({ success: true, requestId: result.rows[0].id });
    } catch (error) {
        res.status(400).json({ error: 'Request already exists' });
    }
});

app.post('/friends/accept', async (req, res) => {
    const { request_id } = req.body;
    const token = req.headers.authorization?.split(' ')[1];
    const user = verifyToken(token);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    try {
        const result = await db.query(
            `UPDATE friend_requests SET status = 'accepted' WHERE id = $1 AND receiver_id = $2`, 
            [request_id, user.id]
        );
        if (result.rowCount === 0) return res.status(400).json({ error: 'Failed to accept' });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('*', (req, res) => {
    res.sendFile(path.join(frontendDist, 'index.html'));
});

io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    const user = verifyToken(token);
    if (!user) {
        return next(new Error('Authentication error'));
    }
    socket.user = user;
    next();
});

io.on('connection', (socket) => {
    console.log(`User connected: ${socket.user.username}`);
    
    socket.join(`user_${socket.user.id}`);

    socket.on('fetch_messages', async (otherUserId, callback) => {
        try {
            const result = await db.query(`
                SELECT * FROM messages WHERE 
                (sender_id = $1 AND receiver_id = $2) OR 
                (sender_id = $3 AND receiver_id = $4) 
                ORDER BY timestamp ASC
            `, [socket.user.id, otherUserId, otherUserId, socket.user.id]);
            callback({ messages: result.rows });
        } catch (error) {
            callback({ error: error.message });
        }
    });

    socket.on('send_message', async (data, callback) => {
        const { receiver_id, encrypted_content } = data;
        
        try {
            const result = await db.query(
                `INSERT INTO messages (sender_id, receiver_id, encrypted_content) VALUES ($1, $2, $3) RETURNING id, timestamp`,
                [socket.user.id, receiver_id, encrypted_content]
            );
            
            const message = {
                id: result.rows[0].id,
                sender_id: socket.user.id,
                receiver_id,
                encrypted_content,
                timestamp: result.rows[0].timestamp
            };
            
            io.to(`user_${receiver_id}`).emit('receive_message', message);
            callback({ success: true, message });
        } catch (error) {
            callback({ error: error.message });
        }
    });

    socket.on('disconnect', () => {
        console.log(`User disconnected: ${socket.user.username}`);
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, async () => {
    await db.initDb();
    console.log(`Server running on port ${PORT}`);
});
