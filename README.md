# Second Look

Compares an apartment at move-in and move-out. A property manager walks through with a phone, the tool finds what changed, AI suggests a label for anything that got worse, and the manager makes the final call.

## Start it

You need [Node.js](https://nodejs.org) 22.18 or newer and one AI key (Claude or Gemini).

1. Run `npm install`
2. Copy `.env.example` to a new file called `.env.local` and paste in one key
3. Run `npm run app`
4. Open http://localhost:3000

On Windows, `start-app.bat` does step 3 with a double-click.

To use a real phone, connect it to the same Wi-Fi and open the "Network" address shown in the terminal. There's no sign-in, so use a network you trust. A narrow browser window also works.

## Use it

1. **Move-in:** choose the Excel file, or press "Use the sample apartment". Add move-in photos.
2. **Move-out:** pick a room. Rate each item, write a note and add a photo. "Couldn't check it" records a missing rating.
3. **Review:** press "Suggest labels", then accept or change each one.
4. **Report:** save it as a web page (into `reports/`) or a PDF.
5. **AI check:** run ten test items with known answers.

To add an item, add a row to the Move-in tab with a new item number, then load the file again. Loading a file clears the move-out entries and keeps move-in photos.

## How it decides

| Step | Done by |
|---|---|
| Better, worse, same or can't compare | Code, from the two ratings |
| Same rating but a new note | Sent to the AI, because the note may describe something the rating missed |
| Suggested label, reason, quote and next step | AI |
| Final label | The property manager |

If a rating is missing, the tool says the item can't be compared and gives no label.

## How the AI is checked

- The AI must quote the move-out note, and code confirms those words are really there.
- Code rejects answers that say nothing changed when the rating dropped, or that mention money or legal matters.
- A rejected answer gets one retry. If it fails again, the manager is told why and chooses the label.
- "Accept" only covers suggestions the AI is sure about and that passed every check.
- If the main Gemini model is busy or out of free requests, a lighter one answers instead. The AI check names the model that was really used.
- Changing a move-out entry clears its old suggestion and decision.

## What's made up and what doesn't work yet

- The apartment, tenant, results and ten test items are made up.
- The "before" photos are real and were taken at home. The "after" photos are the same shots, edited to show damage that matches the sample notes. The floor is tile, standing in for laminate.
- "Fill the rest from the Excel file" is a demo shortcut. It copies the Move-out tab into items nobody has entered.
- The AI reads notes, ratings and ages. It doesn't look at photos.
- It handles one apartment at a time, and has no sign-in or offline mode.
- Ten test items show how the AI behaves, but are too few to prove accuracy.
- It never decides who pays and doesn't give legal advice.

## Privacy

Photos are shrunk, and location and camera details are removed before saving. Photos and entries stay in `data/`, which isn't committed. Notes, ratings and item details are sent to the AI service you choose. The saved report includes its photos.

## Built with

Next.js, React, read-excel-file and the Atkinson Hyperlegible Next font. Claude wrote most of the code. Run `npm test` for the rule checks.
