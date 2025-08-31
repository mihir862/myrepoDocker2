const express = require('express');
const axios = require('axios');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;
const FLASK_URL = process.env.FLASK_URL || 'http://backend:5000';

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
    const response = await axios.post(`${FLASK_URL}/process-form`, req.body);
    res.json(response.data);
  } catch (error) {
    console.error('Error connecting to Flask:', error.message);
    res.status(500).json({ error: 'Failed to process form' });
  }
});

app.listen(PORT, () => {
  console.log(`Frontend server running on port ${PORT}`);
});