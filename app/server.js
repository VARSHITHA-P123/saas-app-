const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => {
  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>SaaS Application</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
        }
        .container {
            text-align: center;
            padding: 40px;
            background: rgba(255, 255, 255, 0.1);
            backdrop-filter: blur(10px);
            border-radius: 20px;
            box-shadow: 0 8px 32px 0 rgba(31, 38, 135, 0.37);
            border: 1px solid rgba(255, 255, 255, 0.18);
            max-width: 600px;
        }
        h1 {
            font-size: 3em;
            margin-bottom: 20px;
            animation: fadeInDown 1s ease-out;
        }
        .emoji { font-size: 4em; margin-bottom: 20px; animation: bounce 2s infinite; }
        p { font-size: 1.2em; margin: 15px 0; opacity: 0.9; }
        .info-box {
            background: rgba(255, 255, 255, 0.2);
            padding: 20px;
            border-radius: 10px;
            margin-top: 30px;
        }
        .info-item { margin: 10px 0; font-size: 0.9em; }
        .label { font-weight: bold; color: #ffd700; }
        @keyframes fadeInDown {
            from { opacity: 0; transform: translateY(-20px); }
            to { opacity: 1; transform: translateY(0); }
        }
        @keyframes bounce {
            0%, 100% { transform: translateY(0); }
            50% { transform: translateY(-20px); }
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="emoji">🚀</div>
        <h1>Welcome!</h1>
        <p>Your SaaS Application is Live</p>
        <p>Successfully deployed on OpenShift</p>
        
        <div class="info-box">
            <div class="info-item"><span class="label">Version:</span> 1.0.0</div>
            <div class="info-item"><span class="label">Pod:</span> ${process.env.HOSTNAME || 'unknown'}</div>
            <div class="info-item"><span class="label">Time:</span> ${new Date().toLocaleString()}</div>
            <div class="info-item"><span class="label">Status:</span> ✅ Running</div>
        </div>
    </div>
</body>
</html>
  `;
  res.send(html);
});

app.get('/api', (req, res) => {
  res.json({ 
    message: 'SaaS Application Running',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    pod: process.env.HOSTNAME || 'unknown'
  });
});

app.get('/health', (req, res) => {
  res.json({ status: 'healthy' });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

// Made with Bob
