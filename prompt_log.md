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

<!-- TODO (me): add the later prompts verbatim, which part I wrote myself, and where AI got it wrong. -->

## Session 1, continued: renaming and planning my part

### Prompt 3
> yes make the public repo and push, I have an iPhone

Claude created the public repo and pushed it. CI passed on the first push.

### Prompt 4
> I dont like bull run can you change it to something else. Suggest some names. I like the idea of making my own upgrades.

Claude suggested Rent Is Due, Market Mayhem, Bet the House and Sunday Money. I picked **Market Mayhem**. I'm also going to design and code my own upgrades in `src/engine/upgrades.ts` as the part I own.
