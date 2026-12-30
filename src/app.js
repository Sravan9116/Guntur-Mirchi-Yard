const path = require('path');

if (process.env.SKIP_DOTENV !== 'true' && process.env.NODE_ENV !== 'test') {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
}

const express = require('express');
const cors = require('cors');
const userRoutes = require('./route/userRoutes');
const mirchiRoutes = require('./route/mirchiRoutes');
const { getSupabaseReadiness } = require('./config/supabase');

const app = express();
const publicDir = path.join(__dirname, '..', 'public');

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static assets and organized HTML pages
app.use(express.static(publicDir));

// Compatibility routes for files kept untouched (such as Contact.html or legacy script paths)
app.get('/Contact.css', (req, res) => {
  res.sendFile(path.join(publicDir, 'styles', 'Contact.css'));
});
app.get('/h-7.jpg', (req, res) => {
  res.sendFile(path.join(publicDir, 'assets', 'h-7.jpg'));
});
app.get('/iht.jpg', (req, res) => {
  res.sendFile(path.join(publicDir, 'assets', 'iht.jpg'));
});
app.get('/default-profile.png', (req, res) => {
  res.sendFile(path.join(publicDir, 'assets', 'mirchi.png'));
});

// API routes
app.use('/api/users', userRoutes);
app.use('/api', mirchiRoutes);

// Root route serves login entry page
app.get('/', (req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

async function startServer(portOverride) {
  const port = portOverride || process.env.PORT || 3001;
  return new Promise((resolve) => {
    const server = app.listen(port, async () => {
      const readiness = getSupabaseReadiness();
      console.log(`Server is running on http://localhost:${port} (dbMode=${readiness.mode})`);

      if (process.env.ENABLE_NGROK === 'true') {
        try {
          const ngrok = require('ngrok');
          const url = await ngrok.connect(port);
          console.log(`Your server is publicly accessible at ${url}`);
        } catch (error) {
          console.error('Error connecting ngrok:', error.message);
        }
      }
      resolve(server);
    });
  });
}

if (require.main === module) {
  startServer();
}

module.exports = app;
module.exports.startServer = startServer;
