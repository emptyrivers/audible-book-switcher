# Audible Book Switcher

A small Chrome extension that puts the Audible web player on the left, in dark mode, and your book list on the right, so you can switch books without going back to the library page.

- **Listen now** buttons open the player in the same tab instead of a small pop-up window
- **Continue listening**: recently opened books first, then others you've started
- **Library**: every book, searchable by title or author
- **Shortcuts**: `B` jumps to the search box, `Enter` plays the top search result, `Esc` clears the search

## Install

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose this folder.
3. Open a book on Audible with **Listen now**.

If you use a dark mode extension, turn it off for the player page so the two don't clash.

After changing the code, click the reload icon on the extension's card, then reload the player.

## How it works

`listen-now.js` runs on all of audible.com and redirects the pop-up that **Listen now** opens.

`layout.css`, `dark.css` and `content.js` apply only to `https://www.audible.com/webplayer`. The first moves the player to the left (the list goes underneath in windows narrower than 720px), the second gives it the same dark colours as the list, and the third adds the book list. It reads the book list from the Audible library page using your existing sign-in, and switches books by loading `/webplayer?asin=<book ID>`. The book list and recent books are kept in the browser's local storage.

It depends on the library page's HTML, so an Audible redesign can break it. Start with `parseRow` in `content.js` if books go missing. Only audible.com is supported, not the regional sites.
