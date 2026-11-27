# One-to-One Web Chat

A college-level full-stack demo for browser-based private chat. Two users can join the same room code from separate browser windows and exchange real-time messages through WebSockets.

## Features

- Username and room-code based joining
- Maximum two active users per room
- Real-time messaging with timestamps
- Online/offline and peer presence indicators
- Typing indicator
- Responsive WhatsApp-inspired chat interface
- In-memory chat history for the latest messages while the server is running

## Tech Stack

- Frontend: HTML, CSS, JavaScript
- Backend: Node.js, Express.js
- Real-time transport: WebSocket using the `ws` package

## Run locally

```bash
npm install
npm start
```

Open `http://localhost:3000` in two browser windows. Enter different usernames and the same room code.

## Use with someone far away

The other person does not need this project, Node.js, or npm. They only need a browser and the public URL of the deployed server.

Deploy this project to any Node.js hosting service that supports a long-running WebSocket server:

1. Upload this folder to a Git repository.
2. Create a Node.js web service from that repository.
3. Use `npm install` as the build command and `npm start` as the start command.
4. Set the service port from the hosting provider's `PORT` environment variable. This project already reads it automatically.
5. Open the generated HTTPS URL and share it with the other person.

Both people open that same URL, choose different usernames, and enter the same room code. The app automatically uses `wss://` when the public site uses HTTPS.

You can check whether the deployed server is running by opening `/health` on the public URL. It should return:

```json
{"status":"ok"}
```

### Important limitations

- Chat history is kept in memory, so it is lost when the server restarts or is redeployed.
- Each room supports two active users.
- Anyone who knows a room code can join that room; authentication can be added later for private accounts.
- The browser loads React from `unpkg.com`, so users need internet access.

## Project Structure

```text
server.js          Express server and WebSocket message routing
public/index.html Chat UI
public/styles.css Responsive styling
public/app.js     Browser WebSocket client
```

## Notes

Chat history is stored in memory to keep the project easy to run. MongoDB can be added later by saving each `chat` message with its room code, sender, text, and timestamp.
