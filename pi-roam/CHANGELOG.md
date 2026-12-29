## [0.2.1]

### Added

- Model selector in the work details tab's "Auto" control, as Trae CN draws it: a popover with the Auto switch (the member session follows the team's Session defaults model, clearing the session's own choice) and the list of models offered to the member session (provider letter mark, model name, context window, check on the chosen one). A pick sets the member session's model through the session agent's Configure control.

## [0.2.0]

### Added

- Member capability configuration (thing kind `dsh.agentteam.member-config`): toolbox (plugins, skills, MCP servers) and knowledge base (links, files) per member, edited in the workbench's Capabilities tab and rendered into the member session's prompt by the worker harness (`team-toolbox-knowledge`).
- Office (thing kind `dsh.agentteam.office`): `addMember` makes a new member with its session, instructions, member thing and capability configuration; the Create Agent sheet fills it.
- Team norms: a fixed instructions thing (团队工作规范) in every team, edited in the workbench's Team Norms tab.
- Per-member instructions split into 角色设定 and 工作方法; each member gets its own capability configuration when the team is set up.
- The Agent Team app rewritten to follow the Trae CN AgentTeam look and copy: rail with pinned members and live state, Trae-style chat (quoted replies, task pills, file cards, rounded composer), workbench tabs (work details, capabilities, team norms, computer), task overview board (four columns with tinted headers, list view, status filter, search), artifact space (card grid, kind filter, search), Agent Flow screen (empty-state illustration, flow cards per task), bilingual UI text.

### Changed

- Task status wording and filters follow Trae CN (全部任务, 进行中, 已完成, 受阻, 失败); artifact tabs use 由我创建 / 共享给我.

## [0.1.0]

### Added

- First version: the Agent Team workspace kind, its team assistant and specialist members in their own sessions, task dispatch and report tools, and the Agent Team app (team chat, task overview, artifact space, agent flow and workbench).
