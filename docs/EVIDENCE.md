# Sheen: evidence

Taken from the Calm lab report of 22 December 2026 and cut down to this game. Bots, scripts and AI readers, no people.

## Where it came from

- **Idea:** Push through a film. The raft lets go as free bubbles. Depth: dividing the whole raft.
- **Closest relatives:** [Tiny Bubbles](https://pinestreetcodeworks.com/tiny-bubbles/), 2018: soap physics, but colour matching
- Tiny Bubbles (Pine Street Codeworks, 2018) also simulates soap cells, but it is a colour-matching game where you inject dye. The counting underneath is close to “make ten” number puzzles.
- **What worries me:** Counting small lights that drift. It is also the easiest of the three to play without thinking on early boards, and then the first dead end can surprise you.

## Depth

1,000 random boards each. The control is plain match-3, where planning ahead beat greedy play on 77.6% of boards.

|Rules, 1,000 seeds|Lookahead beats greedy, 3 moves ahead|Lookahead beats greedy, to the end|Boards solved: random / greedy / planner|Verdict|
|---|---|---|---|---|
|Sheen, rings of six, 25 cells|**19.5%**|90.4%|0% / 4% / 92%|Pass only with a longer plan|
|Match-3 control|77.6%|not comparable|–|Reference|

Always taking the biggest gain first fails at board 4 (0% solved). Looking only three moves ahead mostly ties with it (65% ties): the depth is in planning the whole division, not in clever single moves.

## Touch and pace

- A casual bot reached a dead end on 94% of plays. The board had been lost for 3 to 4 moves by then and took 4 to 5 undos to rescue. That is why the undo button warms.
- Short or long settle barely changes this game.
- With a simulated 12 px thumb wobble the right move landed 75% by drag and 48% by tap. On late boards an ordinary wobble picks the wrong film 6–8% of the time. This is the weakness to watch.

Snapping notes to a beat adds 78–86 ms on average, so notes play at once.

## Cold reads

Three fresh AI readers saw eight frames covering about three seconds, with no name or explanation.

- **What they said happened:** Breaking a wall merges two cells; make every cell five
- **How sure of the rule:** 85–95%
- **Want to see it again:** 3 out of 5, from all three

Most said the board shown looked too easy to be a puzzle. A clip should show a middle move with a visible choice, not the easy last one.

## Checks that passed

- All 16 path boards solve through scripted press, drag and release.
- Undo, resume, daily, endless and bonus boards work. 4,000 random touches raised no error.
- Every state still differs by shape or count in simulated colour blindness and in greyscale.
- No network calls.
- After this folder was split out of the lab, every one of the 475 frames compared across the three games matched the original. One Zephyr frame needed the old launcher's leftover image in memory to match.

## Five-person test script

Allow 20 minutes a person, one at a time, on your phone. Choose people who have not seen any of this. These numbers are fixed now, before any data.
- Before each person, tap the game’s name three times and press Start again to clear the log. Clear the page’s site data in the browser too, so the path starts at board 1.
- Hand over the phone with the game open. Say only: “Play this. I can’t answer questions, but say what you’re thinking.”
- Stay quiet for five minutes. Note the first sigh, smile, frown or “oh”, and which board it was on.
- Put the phone face up on the table and say “I need two minutes to write something down.” Watch whether they pick it up again.
- Ask three questions: “What were you trying to do?” “Would you open it tonight in bed?” “Would you send that picture to someone?”
- Tap the game’s name three times, press Copy and send the log to yourself.

|Measure|Where it comes from|Pass|Kill|
|---|---|---|---|
|First move, board 1|first in the log|4 of 5 under 8 s|2 or more over 15 s|
|First solve, board 1|solve in the log|4 of 5 under 20 s|2 or more over 40 s|
|Can say the goal|Question 1|4 of 5|2 or fewer|
|Reaches board 5 in five minutes|Boards marked solved|3 of 5|0 or 1|
|Starts another board without a prompt|asked is “next” or “again”|4 of 5, twice or more|2 or fewer|
|Undos on boards 4 to 6|undos in the log|Median 1 to 8|Median over 15, or any quit straight after an undo run|
|Picks the phone up in the pause|You watch|2 of 5|Nobody|
|Would open it tonight|Question 2|2 of 5 say yes|Nobody does|

It goes forward with six or more passes and no kills. Two kills end it.

Five people can show you a broken game. They cannot tell you retention.

## Not tested

- **A real phone.** No frame rates, touch latency, vibration or battery figures. Speed is script time in a slowed desktop browser.
- **People.** Whether any of this is calming, or fun after ten minutes.
- **Sound by ear.** I wrote and timed it, but have not heard it. Listen on headphones and on the phone speaker.
- **Saving a picture on your phone.** The page asks you to press and hold the picture. Check that works where you open it.
