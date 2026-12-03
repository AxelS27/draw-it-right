# Draw It Right!

**Small doodles. Big fun.**

**Draw It Right!** is a fast-paced multiplayer party drawing game for **2 to 40 players**. Everyone gets the same secret prompt, sketches it on a private canvas before the timer runs out, and an AI judges how clearly and quickly it recognizes your drawing!

Play directly in your browser on desktop, tablet, or phone: **[drawitright.vercel.app](https://drawitright.vercel.app)**

---

## How to Play

### 1. Sign In & Customize Your Avatar
- Click **Log in** and sign in with your Google account.
- Pick a short display name and customize your starter avatar (character, color, expression, and accessory).
- Earn coins by playing matches and visit **The Doodle Shop** to unlock new looks (all items are purely cosmetic!).

| Pick Your Username | Customize Your Character |
| :---: | :---: |
| <img src="docs/images/setup-username.jpg" alt="Pick your username" width="420"/> | <img src="docs/images/setup-character.jpg" alt="Customize your character" width="420"/> |
| **The Doodle Shop (Colors & Preview)** | **The Doodle Shop (Accessories)** |
| <img src="docs/images/shop-colors.jpg" alt="The Doodle Shop colors and live preview" width="420"/> | <img src="docs/images/shop.png" alt="The Doodle Shop accessories" width="420"/> |

### 2. Create or Join a Room
Once you're in the lobby, you have three easy ways to jump into a game:
- **Create Room:** Host your own party! Choose the number of rounds (1-10, default 7), drawing timer, max players (up to 40), 2x final round points, reactions, and late join.
- **Browse Servers:** View active rooms without needing a code, filter by **Open slots** or **Locked**, and sort by player count.
- **Enter a Room Code / Scan QR:** Type a 6-digit room code from a friend or open their invite link directly.

| Create Room Settings | Browse Active Servers |
| :---: | :---: |
| <img src="docs/images/create-room.jpg" alt="Create Room settings" width="420"/> | <img src="docs/images/available-servers.jpg" alt="Available servers browser" width="420"/> |

| Desktop | Tablet (iPad) | Mobile |
| :---: | :---: | :---: |
| <img src="docs/images/lobby-desktop.jpg" alt="Main Lobby on desktop" width="320"/> | <img src="docs/images/ipad-lobby.jpg" alt="Main Lobby on iPad" width="300"/> | <img src="docs/images/mobile-lobby.jpg" alt="Main Lobby on mobile" width="160"/> |

### 3. Hang Out in the Waiting Room
- Share your 6-digit room code, invite link, or QR code with friends.
- Chat in real time and send floating emoji reactions (`👋`, `😂`, `🔥`, `❤️`, `🎉`) while waiting for everyone to arrive.
- Hosts can **Lock/Unlock** the room, **Edit room** settings, manage players, and press **Start game** once at least 2 players are ready.

| Waiting Room & Live Chat | QR Code Invite |
| :---: | :---: |
| <img src="docs/images/waiting-room.jpg" alt="Waiting room with players and room chat" width="420"/> | <img src="docs/images/qr-invite.jpg" alt="Scan QR code to join the room" width="420"/> |

### 4. Draw Fast & Beat the AI
- **Prompt Reveal (3 seconds):** Everyone sees the exact same prompt (for example, *cat*, *rocket*, *pizza*, or *The Eiffel Tower*).
- **Private Canvas:** Sketch with the brush, straight-line tool, eraser, and undo/redo. Nobody else can see your drawing while you work!
- **Live AI Guesses:** As you draw, the AI continuously predicts what your sketch looks like so you know if you're on the right track.
- **Surprise Events & Sabotages:** Some rounds trigger secret event cards! Choose a **Chaos Twist** for the whole room (like *Speed Blitz*, *2x Points*, or *Precision*) or send a **Random Sabotage** curse (*Upside Down*, *Shake*, *Mirror*, *Ghost Ink*, *No Undo*, *One Line*, and more) to shake up other artists.

<p align="center">
  <img src="docs/images/drawing-round.jpg" alt="Drawing round with live AI guess" width="760"/>
</p>

### 5. Results, Leaderboard & Final Podium
- **Round Results:** See your own drawing, what the AI guessed, its confidence score, and the top drawings of the round.
- **Leaderboard:** Track cumulative points across every round. Hosts can click **Next** anytime to keep the party moving faster.
- **Final Podium:** Celebrate the top 3 winners with confetti, explore every drawing from the match in the **View Drawings** gallery (filterable by round and player), download or share a **Share Result** card, or hit **Play Again** for an instant rematch!

| Round Results | Leaderboard | Final Podium |
| :---: | :---: | :---: |
| <img src="docs/images/round-results.jpg" alt="Round results showing top drawings" width="280"/> | <img src="docs/images/leaderboard.jpg" alt="Cumulative leaderboard" width="280"/> | <img src="docs/images/final-podium.jpg" alt="Final podium celebration" width="280"/> |

---

## How Scoring Works

Every round, the AI evaluates your drawing and awards points across four categories:

| Category | Max Points | How to Earn It |
| --- | --- | --- |
| **Correct Target** | `500` | The AI's top guess matches the round prompt |
| **AI Confidence** | `1,000` | How confident the AI is that your sketch matches the prompt |
| **Speed & Streak** | `250 - 500` | Finish faster and keep consecutive correct rounds going (`+250` streak) |
| **Special Bonuses** | `2x` / `+400` | Final round **2x Points** multiplier or **Precision** round (`>= 85%` confidence) |

Players also earn **coins** at the end of a match to spend in **The Doodle Shop**.

---

## Tips for High Scores
- **Draw bold, simple shapes first** so the AI recognizes the silhouette right away.
- **Keep your strokes clear** rather than adding tiny background clutter.
- **Watch the live AI bar** while sketching to see when the AI locks onto the target word.
