const express = require('express');
const axios = require('axios');
const path = require('path');
const cors = require('cors');

const app = express();
const DEFAULT_PORT = 3000;
const PORT = process.env.PORT || DEFAULT_PORT;
const FLASK_URL = process.env.FLASK_URL || 'http://127.0.0.1:5000'; // local dev

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// Routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.post('/api/submit', async (req, res) => {
  try {
    // ✅ match Flask backend route
    const response = await axios.post(`${FLASK_URL}/submit`, req.body);
    res.json(response.data);
  } catch (error) {
    console.error('❌ Error connecting to Flask:', error.message);
    res.status(500).json({ error: 'Failed to process form' });
  }
});

// ✅ Improved listen with error handling
const server = app.listen(PORT, () => {
  console.log(`✅ Frontend server running on port ${PORT}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    const newPort = PORT + 1;
    console.warn(`⚠️ Port ${PORT} in use, retrying on port ${newPort}...`);
    app.listen(newPort, () => {
      console.log(`✅ Frontend server now running on port ${newPort}`);
    });
  } else {
    console.error('❌ Server error:', err);
  }
});
