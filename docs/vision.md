# Vision & design direction

_Last updated: 2026-08-17. This is the "what LifeSim is trying to be" doc:
positioning, pillars, and the emergent-mechanics direction. Committed features
live in [features.md](features.md); prior-art verdicts live in
[research/simulation-literature.md](research/simulation-literature.md)._

## One-liner

**Watch primitive autonomous individuals struggle to survive, then self-organize
into families, tribes, leaders and economies — and read the history they leave
behind.**

## What it is

LifeSim is a **god's-eye observer sandbox**. You set up a world and watch it run
itself. The interest is the *emergent story* — who allies with whom, which tribe
elects a leader, which one starves, which one raids its neighbour — and the
*history* that accumulates over many generations.

This is a deliberate reframing away from the original "Dwarf Fortress / RimWorld
/ Song of Syx" comparison. Those are **colony-management** games where the player
gives orders and pursues goals. LifeSim's closest relatives are the
**observe-and-nudge** sandboxes:

- **WorldBox** — a petri dish where creatures with traits and needs form
  kingdoms, and "it's your choice to help or watch."
- **Ages of Conflict** — "observe customized AI nations… **this is not a strategy
  game**," plus a full recorded history and statistics.
- **Fantasy World Manager** — "a tool for creating, simulating, and **observing**
  living fantasy worlds."

What none of those three fully deliver — and what LifeSim aims at — is
**individual depth from the bottom up**: WorldBox agents are shallow and Ages of
Conflict has no individuals at all (it is nation-level). LifeSim wants
Dwarf-Fortress-grade individuals (family, friends, enemies, a job, a
personality) *and* the god-observer framing *and* a low-tech-to-progression arc
in the spirit of Dawn of Man / The Universim.

## What it is not

- **Not a colony-management game.** The player does not queue jobs, assign work,
  or control units. Agents decide for themselves.
- **Not a strategy game.** There is no win condition and no opponent to beat.
- **Not a deep internal-biology sim.** See the observability rule below.

The "game," to the extent there is one, is **observation + light god-tools +
a readable chronicle** — not a colony you run.

## Design pillars

1. **Emergence over authorship.** Groups, leaders, economies, wars and feuds
   should *arise* from simple per-agent rules, not be scripted.
2. **Observable at a glance.** Every simulated quantity must change something the
   viewer can *see* — a decision, a movement, a colour, an event in the log.
3. **A progression arc.** Agents start primitive and struggling; civilization is
   something they *develop into* when they survive, not a starting condition.
4. **Depth where it pays.** Individual depth is expensive at scale, so it only
   goes where it produces visible emergence.

## Core design rules

### The observability rule

> Only simulate a variable if it changes a **visible decision or behaviour.**

Food *quality* passes: agents visibly seek better food, so it drives choices.
A full digestion system fails: invisible, tedious, and it changes no decision.
This is the same "model individual elements only where it pays" discipline the
research doc draws from Dwarf Fortress — restated as a hard filter for new
mechanics.

### The struggle → surplus → innovation loop

The engine of the progression arc, and ideally *emergent* rather than scripted:

- While food is scarce, all effort goes to survival — no time to innovate,
  socialize, or reproduce.
- Once a group banks a **surplus** (safety), agents gain "free time" → a chance
  to invent, form bonds, and have children.
- A crash throws them back into survival mode.

This self-regulates: hardship keeps a population primitive; stability lets
culture bloom; disaster resets it. It also keeps most agents in a *cheap* survival
state most of the time, which helps the depth-×-count budget.

### Depth × count is a fixed budget

Per-agent per-tick work stays lean so the sim can hold thousands. Relationship
graphs and inherited feuds are the expensive parts; the observability rule keeps
depth from creeping in where it would not earn its cost. (See research doc
Theme 1.)

## Emergent-mechanics direction (candidate systems, not commitments)

These are the brainstormed directions that express the pillars. They are design
*candidates* to be specced per milestone, not committed features.

### Relationships & families

- Each agent remembers an **opinion** of others, nudged by shared events (ate
  together +, helped +, stole −, kin +). Friends drift together; enemies avoid.
- Kinship (parents / children / siblings) tracked → families that bias
  cooperation.
- **Inherited opinions**: a child inherits a parent's friends *and enemies* →
  feuds that span generations, the seed of long-run history.

### Tribes & leadership

- Clusters of near + friendly + related agents coalesce into a **named, coloured
  tribe** with a rough territory.
- A **prestige-based chief** emerges (age, strength, good at feeding others, many
  allies) and sets a **group goal** (migrate, defend, stockpile) that others fold
  into their own decisions, weighted by a "deference" trait.
- Bold / low-deference agents may ignore the chief and **splinter into a new
  tribe** — visible drama.

### Economy & specialization

- Agents drift into **roles** (forager / hunter / water-carrier / builder) by
  aptitude and what the group is short of. Emergent division of labour.
- **Sharing vs. hoarding**: a generous agent gives surplus to kin/friends and
  gains prestige; a greedy one hoards. Visible flow of goods; communal stockpiles
  worth raiding.

### Tech progression

- Tech unlocks by *doing*, as visible upgrades: digging stick → spear → **fire**
  (cook + night safety) → shelter → **farming** → storage.
- Gated by the struggle→surplus loop: innovation happens only with free time.

### Food tiers (observable incentives)

- berries (low, safe) · roots (low, reliable) · **meat** (high energy, risky
  hunt, spoils fast) · fish (medium) · **cooked** (bonus once fire exists) ·
  honey/sweet (mood boost).
- Better food → faster recovery, better mood, healthier offspring → a real
  incentive ladder pulling agents toward hunting, cooking and farming.

### Mood & drama

- A light **mood meter** (needs + social + events): low mood → wander off, refuse
  to work, pick fights, or leave the tribe. A few visible **traits**
  (brave/cowardly, generous/greedy, loner/social) give personality.

### The chronicle

- A **history log** of notable events ("a chief was elected," "two tribes went to
  war," "a great forager died") turns the raw sim into readable stories — the
  WorldBox / DF-Legends appeal, and arguably the single most important
  "fun to watch" feature.

## Open tensions

- **Individual depth vs. scale.** WorldBox and Ages of Conflict stay cheap by
  being shallow (or nation-level). LifeSim wants DF-grade depth *and* thousands of
  agents — the hardest corner. The struggle→surplus loop and the observability
  rule are the two levers that keep it affordable.
- **How much god-interference?** The reference games differ (WorldBox: heavy god
  powers; Ages of Conflict: mostly setup-then-watch). LifeSim's control model —
  pure observation, or observation plus light god-tools — is still open.
