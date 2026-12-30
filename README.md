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
3. **Review:** press "Suggest labels". Two AIs look at each item separately. Accept or change each label.
4. **Report:** save it as a web page (into `reports/`) or a PDF.
5. **AI check:** run 15 test items with known answers.

To add an item, add a row to the Move-in tab with a new item number, then load the file again. Loading a file clears the move-out entries and keeps move-in photos.

## How it decides

| Step | Done by |
|---|---|
| Better, worse, same or can't compare | Code, from the two ratings |
| Same rating but a new note | Sent to the AI, because the note may describe something the rating missed |
| Suggested label, reason, quote and next step | Two AI models, which never see each other's answer |
| Whether the two AIs agree | Code |
| Final label | The property manager |

If a rating is missing, the tool says the item can't be compared and gives no label.

## How the AI is checked

- Two different AI models label each item separately. If they disagree, or either one is unsure, the item goes to the manager with both answers shown.
- This came from testing. With one AI, the check scored 8 of 10 (`reports/scorecard-one-ai.json`). Both misses were unclear items where it should have asked a person, and an earlier run with a different model had answered them differently.
- Latest result (`reports/scorecard.json`): together they got 14 of 15 right. Alone, they got 14 and 11. The pair caught three of the weaker AI's four misses. The one miss left was bubbled paint, where both confidently said maintenance.
- The AI must quote the move-out note, and code confirms those words are really there.
- Code rejects answers that say nothing changed when the rating dropped, or that mention money or legal matters.
- A rejected answer gets one retry. If it fails again, the manager is told why and chooses the label.
- "Accept" only covers labels both AIs agree on, are sure about, and that passed every check.
- If a Gemini model is busy or out of free requests, another one takes its place. The two AIs never share a model, and the AI check names the ones really used.
- Changing a move-out entry clears its old suggestion and decision.

## What's made up and what doesn't work yet

- The apartment, tenant, results and 15 test items are made up.
- The "before" photos are real and were taken at home. The "after" photos are the same shots, edited to show damage that matches the sample notes. They were edited with AI tools (Gemini and Claude). The bedroom door has no move-in photo on purpose, to show that case. The floor is tile, standing in for laminate.
- "Fill the rest from the Excel file" is a demo shortcut. It copies the Move-out tab into items nobody has entered.
- The AI reads notes, ratings and ages. It doesn't look at photos.
- It handles one apartment at a time, and has no sign-in or offline mode.
- 15 test items show how the AIs behave, but are too few to prove accuracy.
- Two AIs can still agree on a wrong label, so a person makes every final choice.
- It never decides who pays and doesn't give legal advice.

## Privacy

Photos are shrunk, and location and camera details are removed before saving. Photos and entries stay in `data/`, which isn't committed. Notes, ratings and item details are sent to the AI service you choose. The saved report includes its photos.

## Built with

Next.js, React, read-excel-file and the Manrope font. Claude wrote most of the code. Run `npm test` for the rule checks.
