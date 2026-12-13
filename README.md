# Mudroom Saloon Games

Mudroom Saloon Games is an open-source collection of Old West-themed, touch-friendly web browser games inspired by the classic MegaTouch countertop arcade machines. Designed for a dedicated touchscreen gaming machine, the games can also be enjoyed on a regular computer using a mouse.

## Play Online

No installation or GitHub account is required. Just open either of these links in your browser:

- **[Play at Road Tripping Games](https://www.roadtrippinggames.com/mudroom-saloon-games)**
- **[Play on GitHub Pages](https://stockrdb.github.io/mudroom-saloon-games)**

## Screenshots

![Mudroom Saloon Main Menu](screenshots/main-menu.webp)

## Game Screenshots

| Klondike Solitaire | Western Chess |
| :---: | :---: |
| ![Klondike Solitaire](screenshots/klondike-solitaire.webp) | ![Chess](screenshots/chess.webp) |
| **Video Poker** | **Blackjack** |
| ![Video Poker](screenshots/video-poker.webp) | ![Blackjack](screenshots/blackjack.webp) |
| **Mahjong Solitaire** | **Hangman** |
| ![Mahjong](screenshots/mahjong.webp) | ![Hangman](screenshots/hangman.webp) |

## The Story Behind the Project

We have an Old West-themed bar in our house, the "Mudroom Saloon". We have a couple of original MegaTouch arcade machines in there that our family loves to play. Unfortunately, one of the machines broke, so I decided to build my own modern replacement--focusing on classic games that we all enjoy playing: Solitaire, Chess, Blackjack, Video Poker, Mahjong Solitaire, and Hangman.

The idea was to recreate the fun of a classic countertop touchscreen arcade machine while giving the games and interface a distinctive Old West personality that fits right in with our saloon.

## Hardware and Software

My gaming machine uses the following setup:

| Component | Description |
| --- | --- |
| Display | 17-inch "Thinlerain" 4:3 touchscreen monitor |
| Computer | GMKtec NucBoxG5 Mini PC - Intel N97 processor |
| Memory | 12 GB RAM |
| Operating system | Windows 11 Pro |
| Browser | Google Chrome in kiosk mode |
| Software | HTML, CSS and JavaScript |
| Player controls | Touchscreen only |

The little GMKtec Mini PC runs the games quickly and smoothly, and the inexpensive monitor looks good.  The overall performance is smooth,  snappy, and responsive (iPhone-like, surprisingly).

## Artificial Intelligence (AI)

Yes, AI was used heavily in the creation of the games and interface.  It's so good at that anymore.  Now if I could only get the AI to build the cabinet.

## Building the Arcade Cabinet

The next phase of the project is to build a custom Western-themed cabinet for the touchscreen and Mini PC.  More on this effort later.

## Setting Up a Dedicated Touchscreen Kiosk

My machine is configured to provide a kiosk-style experience using both Google Chrome and Windows 11. Players have no keyboard or mouse available, and the goal is to keep them inside the gaming interface without access to the Windows desktop during normal play.

The following steps describe a reproducible setup (at least what worked for me with my Windows 11 / Chrome environment.

### 1. Launch Google Chrome in Kiosk Mode

Create a .BAT file or Windows desktop shortcut with the following target (adjust the Chrome path if necessary):

```text
"C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk "https://stockrdb.github.io/mudroom-saloon-games/"
```

Close existing Chrome windows before launching the .BATch file or shortcut. The browser opens full-screen without its usual address bar, tabs, or navigation controls.

You can also substitute the Road Tripping Games URL or the address of a locally hosted copy.

### 2. Disable Windows Touchscreen Edge Gestures

Windows touchscreen gestures can expose system menus even when Chrome is running full-screen. On supported Windows editions, disable edge swipes using Local Group Policy:

1. Press `Win + R`, enter `gpedit.msc`, and press Enter.
2. Navigate to **Computer Configuration > Administrative Templates > Windows Components > Edge UI**.
3. Open **Allow edge swipe** and set it to **Disabled**.
4. Apply the change and restart Windows.

### 3. Disable Press-And-Hold / Right-Clicking In Windows 11

This disables the Windows touchscreen right-click gesture system-wide (which we especially don't want in Chrome).  

1. Press `Win + R`, enter `control`, and press Enter.
2. Open Pen and Touch (use the Small icons or Large icons view).
4. Select the Touch tab.
5. Select Press and hold.
6. Click Settings.
7. Uncheck Enable press and hold for right-clicking.
7. Click OK, then Apply.
Depending on your touchscreen driver, this setting may not be available.

Alternatively, on newer versions of Windows 11, you can go to:
Settings → Bluetooth & devices → Touch → Additional touch settings
Turn off Enable press and hold to perform a right-click equivalent.

### 4. Disable swipe navigation in Chrome

This disables the Back/Forward navigation swipe gesture in Chrome.

1. Exit kiosk mode.
2. Enter the following in Chrome's address bar:
`chrome://settings/accessibility`
3. Locate "Swipe between pages" and turn if Off.
5. Completely close Chrome and relaunch it in kiosk mode.

### 5. Automatically Start the Games (Optional)

To launch the games whenever the dedicated Windows user signs in:

1. Press `Win + R` and enter `shell:startup`.
2. Copy the Chrome kiosk shortcut into the Startup folder.
3. Sign out and back in to test the setup.

### 6. Restrict Access to Windows

Use a dedicated standard (non-administrator) Windows account for gameplay and keep the keyboard and mouse disconnected during play (or consider a wireless keyboard and mouse/trackpad).

### 7. Exiting Kiosk Mode for Maintenance

Connect a keyboard and press `Alt + F4` to close Chrome when using the shortcut-based kiosk setup. Keep administrative access available for maintenance and updates.

## Running the Games Locally

Clone the repository:

```bash
git clone https://github.com/stockrdb/mudroom-saloon-games.git
cd mudroom-saloon-games
```

Open the website in a browser, or serve the pages using a local static web server. For example, if Python is installed:

```bash
python -m http.server 8000
```

Then visit [http://localhost:8000](http://localhost:8000).

## Bug Reports & Suggestions

This is a personal hobby project and a work in progress. If you discover a bug, have a suggestion for improvement, or have an idea for another game, please [open an issue on GitHub](https://github.com/stockrdb/mudroom-saloon-games/issues). Feedback is always welcome!

## License

This project is released under the [MIT License](LICENSE). Feel free to use, modify, and share it in accordance with the license and any applicable third-party asset licenses.  Enjoy!

