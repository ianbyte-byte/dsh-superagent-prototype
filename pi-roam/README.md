# Agent Team

Agent Team for Pi Roam, adapted from the dsh-superagent prototype in this repository: a team assistant dispatches tasks to specialist agents in their own sessions, with a task overview, an artifact space, an agent flow and a workbench.

## What it adds

- **Agent Team** (workspace kind `dsh.agentteam.team`): a place that holds the team's sessions and tasks. Its make takes a working folder, a machine, the model its sessions start with and Private; it comes with one fixed Session defaults thing, so every session made in it starts in that folder on that machine with that model. It opens with the Agent Team app. Its `made` hook sets the default roster up: the team assistant (团队助理, Super Agent) and five specialists (架构师, 开发工程师, 产品设计师, UI/UX 设计师, 测试工程师), each with its own session, its role instructions and its member thing.
- **Members** (thing kind `dsh.agentteam.member`): made by the plugin's server code. Read shows who they are; Dispatch (the agents', Participant) lets the team assistant call `dispatch` and `send` through its own member thing. The server decides every call from the caller's session and acts as the server through the sessions plugin's `SessionControl`.
- **Tasks** (thing kind `dsh.agentteam.task`): one per dispatch. They hold the brief, the assignee, status (queued, working, done, blocked, failed), the summary, the artifacts and the times. Read shows them; Report (the agents', Participant) lets the assignee call `report`, which records progress or the result and notifies the team assistant's session on done, blocked or failed.
- **The Agent Team app** (`dsh.agentteam.app`): at home the teams list and a New team sheet; in a team the three-pane team room — the rail with the team assistant and members and their live state, the team assistant's chat (the session's transcript and composer) and the workbench (a tab per task: its brief, result, artifacts, activity figures and the assignee's live session; or a specialist's session). Three overview screens sit beside the rail: the task overview, the artifact space and the agent flow. Home gets a tile for the app.
- **The team tools** (behind code mode, the main conversation's only): `dsh__agentteam__member__dispatch` and `dsh__agentteam__member__send` for the team assistant's session, and `dsh__agentteam__member__report` for a specialist's session. Sessions outside a team get no tool.

## For agents

- The team assistant (`团队助理`) gets the team roster in its instructions and calls `await tools.dsh__agentteam__member__dispatch({ member, title, brief })` to dispatch a task, or `await tools.dsh__agentteam__member__send({ member, text })` to forward a follow-up. Each dispatched task puts its id, title and brief in front of that member's agent in its own session.
- A member calls `await tools.dsh__agentteam__member__report({ task, status, summary, artifacts })` when it is done (or blocked, failed, or making progress). A final status notifies the team assistant's session, so the assistant can summarize the result for the person.
- `pi__things__workspace__things({ kind: "dsh__agentteam__member" })` and `kind: "dsh__agentteam__task"` list the members and tasks the agents may see.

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
