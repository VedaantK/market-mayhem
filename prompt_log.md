# Prompt log: Market Mayhem (15-113 Project 3)

## Tools and models
| Tool | Model | Used for |
|---|---|---|
| Claude Code (command line) | Claude Opus 5.5 | Reading the assignment, planning, writing the game engine, UI, tests and CI, balance simulations, browser testing with Playwright |

## Session 1: Mon 11/30: planning and first build

### Prompt 1 (planning)
> Ok, I want to start working on my Project 3 for my coding with AI class. Here is the URL for the project. Can you read through it and outline everythnng that needs to be done. https://www.cs.cmu.edu/~113/project3.html.
>
> For my project I want to make a round based investment simulator. This will be on a phone. Basically I want three different sections, that can each be unlocked at different money levels. First is prediction markets. Second is crpyto investing. Third if full stock market investing. How I want it to work is a week by week investment game, where on the sunday of every week you buy certain upgrades that will help you throught the week make money on whatever investment you are choosing to do. It should be round based in a way that you have to keep on making more and more money every week so you have to chain together good upgrades in a way that makes you more money.
>
> The differnt upgrades should be in a balatro kind of stlye, where there are passive upgrades and also some active upgrades that directly help you during the game.
>
> For precition markets. Have there be a few different sports teams and display the odds, and maybe a few made up statitics. Then the person can bet on which one they want and it randomly will generate a number determining which team won.
>
> For the crpyto, I am not too sure how to gamify it beyond pure random chance. My thought is that it will show a chart of some kind but I do not know how to help determine what direction it will go, so you decide that.
>
> For the stock market, have there be a few larger sectors and then maybe a few headlines that are shown. With this information the person has to predict which stocks will perform well or not, and some upgrades can be like giving him better insight. You can either long or short the stocks based on the news headlines.
>
> How I want the game to work is that at the every week, you load in to a screen. Buy from a varying set of upgrades of a few different rarities, and then set your bets for the week. Then the game will simulate the week, and if the person passes the criteria it goes to the next week and if it does not they have to restart. I want an element of the game to be there is always some luck involved. This can be clearly seen in the prediction market scenario, but for example in the stock market situation if there is a very positive headline, make the odds of that sector going up higher, but not absolute since there is always some variation.
>
> That is the general gist of the game. I want the asthetic to be pretty cartooish and casual and I want it to be a fun and interesting game to play. Can you read through all this, plan out what to make. Ensure it fits the criteria of the assignment. And ask any questions have at all

Claude asked me four questions. My answers:
- Scope: all 3 markets, kept lean.
- Second rubric feature: local SQLite plus stats charts.
- Crypto: the day-by-day "timing" game with a hidden bull/chop/bear mood and noisy Fear & Greed hints.
- I first picked owning the game math, then changed my mind:

### Prompt 2 (my change to the plan)
> I do not think that I would be able to code the game logic myself, give me a smaller and less difficult thing to be in charge of coding. This can be determined later thought, and for now just focus on creating the game

### What Claude built from the plan
- Expo SDK 58 + TypeScript app. The engine in `src/engine/` is pure TypeScript with no React, and is unit tested.
- **Balance problem it found:** its first simulated bots died in week 1 about 90% of the time, even a bot that knew the true odds. It ran bot simulations (400 runs per strategy) and retuned the game:
  - a gentler, ramping weekly goal;
  - a $8 weekly paycheck;
  - 4 games a week;
  - wider market mispricing;
  - lower unlock levels.
- It tested the UI in a browser via Playwright and fixed what it found:
  - the upgrade slots overflowed on narrow phones;
  - selected-team text was unreadable;
  - the shop spending was missing from the weekly breakdown;
  - the stats showed "$-35".

## Session 1, continued: renaming and planning my part

### Prompt 3
> yes make the public repo and push, I have an iPhone

Claude created the public repo and pushed it. CI passed on the first push.

### Prompt 4
> I dont like bull run can you change it to something else. Suggest some names. I like the idea of making my own upgrades.

Claude suggested Rent Is Due, Market Mayhem, Bet the House and Sunday Money. I picked **Market Mayhem**. I'm also going to design and code my own upgrades in `src/engine/upgrades.ts` as the part I own.

## Session 2: Tue 12/1: testing on my phone and coding my part

### Prompt 5
> Is everything pushed to the public repo. List out everything I have to do myself now

### Prompt 6
> Give me the exact commands to type so I can test it

Claude gave me the Expo Go steps. I ran the game on my iPhone.
I thought the game was really fun, I like how claude has put everything together, and I like the upgrades and design it chose.

### Prompt 7
> I ran it the app was pretty good and fun. Now how should I go about coding my own part that is substantial enough for credit

Claude suggested a bigger "Upgrade Pack" with several new mechanics and tests.

### Prompt 8 (my decision)
> I dont need to code this much. I think I could just code 1 upgrades and it would suffice. I like the idea of the Hold bonus, I can make that. Can you  help me code it.

Claude gave me steps and hints with blanks to fill in, not the finished code.

### Prompt 9
> ok I did steps 1-3, check my code, ill make my owm test sfter

### Prompt 10
> ok I fixed it, check again

### Prompt 11
> ok, is everything done. Help me write a test case now that tests the code that I wrote

Claude gave me a test skeleton (the setup function plus TODO comments). I wrote the test (my final version is one test in `__tests__/hold.test.ts`).

### Prompt 12
> ok I wrote the test, check it

Claude checked that my tests catch bugs by temporarily breaking my upgrade two ways. Each break made one of my tests fail.

### Prompt 13
> I am just going to push and commit at the end now. Can you update what all is left to do and write the prompts for the ReadMe and other sections so that I can just answer the questions.

### What I wrote myself
**HOLD Bonus upgrade.** If you put money into crypto and never sell during the week, you get a 5% bonus on the crypto's final value. I wrote:
- the `holdBonus` field and its default in `src/engine/upgrades.ts`;
- the `hold_bonus` upgrade entry in the same file;
- the payout check in `finishWeek` in `src/engine/game.ts`;
- the test in `__tests__/hold.test.ts`.

Claude reviewed my code and pointed out problems, but I typed the fixes.
I had these issues in my code cryptoGainMult not found, multiplying by 0.05, missing "never sold" check, missing comma. I fixed them all

### Prompt 14 (late-game balance)
> I think the game gets too easy after a certain point, and it does not scale very well. I like the first few rounds of the game, but after a while If I hit big on one round I do not even have to play lots of the weeks anymore since I already start the week so far above the weekly ammount. Can you insntead create a system where the weekly quota increases exponentially so that it gets harder as the game goes on, and also have introduce a capital gains tax so that all your earning are taxed more and more so that the problem of having tons of capital and just being able to sit on it is fixed. Test some of these ideas and find the best middle ground of them.

Claude added a capital gains tax setting and simulated 4 goal curves × 4 tax schedules with bots (300 runs each). It measured how many weeks you could do nothing after tripling your money once. With the old settings, that was 9 weeks after a big week 6. Claude picked these settings:
- the goal's weekly growth now starts at +4% and rises 2% each week, capped at +35%;
- the tax starts at 0% and rises 5% a week, capped at 50%.

With these, coasting after a big week 6 lasts about 4 weeks, and weeks 1–3 are nearly unchanged.
It was very good to play and a good combinnation of a challenge as well as having a fun premise and things to do. It felt like a phone game so that was also good.

### Prompt 15 (demo mode for the video)
> I dont think I need to screen share my VS code or any of the actual code but what could they mean by architecure, for the portion of the code I implmented I can just introduce and show the Hold Bouns. Can you add some way for the hold bonus to guranteed show up

Claude added a hidden demo run. Long-press the 🤑 on the home screen to start a run with $160, so crypto is unlocked, and HOLD Bonus is guaranteed as the first card in the week-1 shop (`DEMO` and `newRun(seed, demo)` in `src/engine/game.ts`, plus the long-press in `HomeScreens.tsx`). Normal runs are unchanged.
