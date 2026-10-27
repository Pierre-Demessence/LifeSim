# Vision & design direction

_The "what LifeSim is trying to be" doc: positioning, pillars, and design
rules. Candidate mechanics live in [backlog.md](backlog.md); built features in
[features.md](features.md); prior-art verdicts in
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

LifeSim's closest relatives are the **observe-and-nudge** sandboxes:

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

### The no-omniscience rule

> Creatures know only what they (or their group) have **discovered.**

Information — where water, food, danger and allies are — is a first-class
resource: found by exploring, remembered, and shared, not handed out globally.
This is what makes exploration, discovery spreading through a group, and fatal
isolation into emergent stories rather than mechanics. It also reframes
navigation: a creature heads for a **known** target, so an unmet need with no
known satisfier means *explore*, not beeline. (Realized by sight, bounded
memory and memory sharing; see [features.md](features.md).)

### Depth × count is a dial

Per-agent per-tick work stays lean so the sim can hold thousands. Relationship
graphs and inherited feuds are the expensive parts; the observability rule keeps
depth from creeping in where it would not earn its cost, and heavy per-agent
systems are meant to be toggleable, trading count for depth (see
[design/creature-data.md](design/creature-data.md) and Theme 1 of the research
doc).

## Open tensions

- **Individual depth vs. scale.** WorldBox and Ages of Conflict stay cheap by
  being shallow (or nation-level). LifeSim wants DF-grade depth *and* thousands of
  agents — the hardest corner. The observability rule and keeping most agents in a
  cheap survival state most of the time (see the struggle→surplus loop in
  [backlog.md](backlog.md)) are the levers that keep it affordable.
- **How much god-interference?** The reference games differ (WorldBox: heavy god
  powers; Ages of Conflict: mostly setup-then-watch). LifeSim's control model —
  pure observation, or observation plus light god-tools — is still open.
