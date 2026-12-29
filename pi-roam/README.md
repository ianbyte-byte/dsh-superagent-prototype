# Agent Team

Agent Team for Pi Roam, adapted from the dsh-superagent prototype in this repository and aligned with the Trae CN AgentTeam: a team assistant dispatches tasks to specialist agents in their own sessions, with a task overview, an artifact space, an agent flow and a workbench (work details, capabilities, team norms, computer).

## What it adds

- **Agent Team** (workspace kind `dsh.agentteam.team`): a place that holds the team's sessions, members, tasks, capability configurations and office. Its make takes a working folder, a machine, the model its sessions start with and Private; it comes with one fixed Session defaults thing, so every session made in it starts in that folder on that machine with that model. It opens with the Agent Team app. Its `made` hook sets the default roster up: the team assistant (团队助理, Super Agent) and five specialists (架构师, 开发工程师, 产品设计师, UI/UX 设计师, 测试工程师), each with its own session, two instructions things (角色设定 and 工作方法), its member thing and its capability configuration; the team also gets a fixed instructions thing for the team norms (团队工作规范) and a fixed office thing (团队办公室).
- **Members** (thing kind `dsh.agentteam.member`): made by the plugin's server code. Read shows who they are; Dispatch (the agents', Participant) lets the team assistant call `dispatch` and `send` through its own member thing. The server decides every call from the caller's session and acts as the server through the sessions plugin's `SessionControl`.
- **Tasks** (thing kind `dsh.agentteam.task`): one per dispatch. They hold the brief, the assignee, status (queued, working, done, blocked, failed), the summary, the artifacts and the times. Read shows them; Report (the agents', Participant) lets the assignee call `report`, which records progress or the result and notifies the team assistant's session on done, blocked or failed.
- **Member capability configuration** (thing kind `dsh.agentteam.member-config`): one per member, holding the member's toolbox (plugins, skills, MCP servers) and knowledge base (links, files). The workbench's Capabilities tab edits it; the member's worker harness renders it into that member session's prompt under `team-toolbox-knowledge`, so the configuration reaches the member's model.
- **Office** (thing kind `dsh.agentteam.office`): one per team; `addMember` makes a new member with its session, instructions, member thing and capability configuration, and the workbench's Create Agent sheet fills it.
- **The Agent Team app** (`dsh.agentteam.app`): at home the teams list and a New team sheet; in a team the three-pane team room — the rail (the brand menu with the Pi Roam home entry, the app home entry and the team switcher, pinned members, the agent team list with live state, the overview links), the team assistant's chat on Pi Roam's built-in conversation parts (`Transcript` for the messages, images, attachments, tool cards, queued messages and live answers; `SessionComposer` for the field with file picker, paste and drag-drop attachments, mentions, model and thinking pickers and Stop; the Trae task pills and artifact cards in a compact strip above the composer) and the workbench (a tab per member and per task: work details, capabilities, team norms, computer; a task tab shows its card over the assignee's live session with the same built-in conversation parts). The work details tab's "Auto" control is the model selector: its popover holds the Auto switch (the member follows the team's Session defaults model) and the list of built-in models offered to the member session (provider mark, model name, context window); a pick sets the member session's model through the session agent's Configure control. Three overview screens sit beside the rail: the task overview (four-column board with tinted headers and a list view, status filter and search), the artifact space (card grid with kind filter and search) and the Agent Flow screen (empty-state illustration or one flow card per task). Home gets a tile for the app.
- **The team tools** (behind code mode, the main conversation's only): `dsh__agentteam__member__dispatch` and `dsh__agentteam__member__send` for the team assistant's session, and `dsh__agentteam__member__report` for a specialist's session. Sessions outside a team get no tool.

## Trae CN alignment

The look, copy and layout follow Trae CN 3.4.46 (dark theme): the rail width (320 px), the #262626 canvas and #171717 panels, the task pill, the file card, the profile card, the four workbench tabs and the three overview screens. The chat itself uses Pi Roam's built-in `Transcript` and `SessionComposer` (with the dark semantic tokens scoped to the app root), so the field carries Pi Roam's full session input capabilities (images and attachments, mentions, model and thinking pickers, Stop, queued messages) instead of the earlier custom bubbles and textarea; the task pills and artifact cards that the built-in transcript cannot place inline stand in a compact strip above the composer. The UI text is bilingual (English and 简体中文) and lives in `messages.ts`; the palette is mapped to semantic tokens in `app/agent-team.module.css`. Differences kept on purpose: the model selector lists Pi's offered models with their context windows instead of Trae's price multipliers and subsidy badges; the computer tab shows the session's real folder, model and session; the profile card footer shows the real session connection state instead of an IM connection (IM connections such as Feishu are not implemented); Agent Flow lists one flow per dispatched task instead of user-drawn flows.

## For agents

- The team assistant (`团队助理`) gets the team roster in its instructions and calls `await tools.dsh__agentteam__member__dispatch({ member, title, brief })` to dispatch a task, or `await tools.dsh__agentteam__member__send({ member, text })` to forward a follow-up. Each dispatched task puts its id, title and brief in front of that member's agent in its own session.
- A member calls `await tools.dsh__agentteam__member__report({ task, status, summary, artifacts })` when it is done (or blocked, failed, or making progress). A final status notifies the team assistant's session, so the assistant can summarize the result for the person.
- `pi__things__workspace__things({ kind: "dsh__agentteam__member" })`, `kind: "dsh__agentteam__task"` and `kind: "dsh__agentteam__member-config"` list the members, tasks and configurations the agents may see.

## Develop

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
npm run test:page
```

`npm run test:page` runs the view in a page of a real browser: it needs Chrome or Chromium (`CHROMIUM_BIN` names one it doesn't find by itself).

The tests that import built-in contracts (`@earendil-works/pi-roam/v1/sessions`, `/v1/prompt`, `/v1/server/sessions` and so on) need Pi Roam's package resolved outside the plugin's root: a test server builds against the Pi Roam package the test process loads, and Pi Roam 1.12.0's build refuses an API contract file found under the plugin root's own `node_modules`. In a real Pi the API is the running Pi's install, outside the plugin, so the plugin itself builds anywhere. To run the tests locally with a normal `npm install`, move the install outside the repository and symlink it, e.g. `mv node_modules ../.deps/node_modules && ln -s "$PWD/../.deps/node_modules" node_modules`.
