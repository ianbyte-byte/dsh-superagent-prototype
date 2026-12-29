// The Agent Team app: at home its teams list and a New team form; in a team workspace the three-pane team room —
// the rail, the team assistant's chat and the workbench — or one of the three overview screens (tasks, artifacts,
// agent flow). It holds the team's members, tasks and capability configurations live, and keeps what is picked, the
// opened task tabs and the chat composer's seed in its own state.

import { ButtonLink, Text } from "@earendil-works/elanor-react";
import { idOf, PI_WORKSPACE, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	AppCannotShow,
	type AppProps,
	ErrorLine,
	GroupIcon,
	NotAvailable,
	SheetFrame,
	SmartToyIcon,
	useHeldEach,
	useLinks,
	useMessages,
	useSelection,
	useSheet,
	useThing,
	useThings,
	useWorkspace,
	type ViewRoute,
} from "@earendil-works/pi-roam/v1/web";
import { useCallback, useMemo, useState } from "react";
import {
	AgentTeamApp,
	MemberConfigKind,
	type MemberId,
	MemberKind,
	OfficeKind,
	type TaskId,
	TaskKind,
	TeamsSelection,
} from "../contract.ts";
import { messages } from "../messages.ts";
import { AddMemberForm } from "./add-member.tsx";
import styles from "./agent-team.module.css";
import { ConversationChat } from "./chat.tsx";
import type { ComposerSeed, ConfigView, MemberView, Picked, TaskView } from "./model.ts";
import { NewTeamForm } from "./new-team.tsx";
import type { TeamMode } from "./route.ts";
import { Sidebar } from "./sidebar.tsx";
import { ArtifactsView, FlowView, TasksView } from "./views.tsx";
import { Workbench } from "./workbench.tsx";

/** What a member's hold reads: its whole state. */
const MEMBER_READ = ["role", "blurb", "session", "assistant", "order"] as const;

/** What a task's hold reads: the state the workbench and overviews show. */
const TASK_READ = [
	"title",
	"brief",
	"member",
	"memberName",
	"memberSession",
	"assistantSession",
	"status",
	"summary",
	"artifacts",
	"createdAt",
	"updatedAt",
] as const;

/** What a member capability configuration's hold reads: its member and its items. */
const CONFIG_READ = ["member", "toolbox", "knowledge"] as const;

/** A hold reading no member. */
const NO_READ = [] as const;

/** The app's main area: the teams home when no team workspace is on the path, else the team room. */
export function AgentTeamAppView({ root, focus, route }: AppProps<TeamMode>) {
	if (root === null) {
		return focus === null ? <TeamsHome /> : <AppCannotShow app={AgentTeamApp} target={focus} />;
	}
	return <TeamApp key={root} route={route} team={root} />;
}

/** At home: the teams the reader may open, newest activity first, and the New team sheet. */
function TeamsHome() {
	const { t } = useMessages(messages);
	const links = useLinks();
	const teams = useSelection(TeamsSelection, { workspace: PI_WORKSPACE });
	const sheet = useSheet();
	return (
		<div className={styles.home} data-agent-team-home="">
			<header className={styles.homeHead}>
				<div className={styles.homeHeading}>
					<span className={styles.homeMark} aria-hidden="true">
						<GroupIcon />
					</span>
					<h1 className={styles.homeTitle}>{t("app")}</h1>
				</div>
				<button
					type="button"
					className={styles.outlineBtn}
					data-agent-team-new=""
					onClick={() => sheet.open("new-team")}
				>
					{t("newTeam")}
				</button>
			</header>
			{teams.kind === "loading" ? (
				<Text>{t("loading")}</Text>
			) : teams.kind === "unavailable" ? (
				<NotAvailable />
			) : teams.kind === "failed" ? (
				<ErrorLine text={teams.error} />
			) : teams.rows.length === 0 ? (
				<p className={styles.emptyText}>{t("noTeams")}</p>
			) : (
				<ul className={styles.teamList}>
					{teams.rows.map((row) => (
						<li key={row.row}>
							<ButtonLink
								data-agent-team-row={row.row}
								hierarchy="tertiary"
								href={links.href({ kind: "workspace", workspace: row.row })}
							>
								<GroupIcon />
								{row.name}
							</ButtonLink>
						</li>
					))}
				</ul>
			)}
			{sheet.isOpen("new-team") && (
				<SheetFrame title={t("newTeam")} onClose={() => sheet.close()}>
					<NewTeamForm close={sheet.close} />
				</SheetFrame>
			)}
		</div>
	);
}

/** A team workspace: the rail, the chat or overview screen, the workbench and its sheets. */
function TeamApp({ team, route }: { readonly team: WorkspaceId; readonly route: ViewRoute<TeamMode> }) {
	const { t } = useMessages(messages);
	const sheet = useSheet();
	const ws = useWorkspace(team, ["info"]);
	const memberRows = useThings(team, { kind: MemberKind, from: "here" });
	const taskRows = useThings(team, { kind: TaskKind, from: "here" });
	const configRows = useThings(team, { kind: MemberConfigKind, from: "here" });
	const officeRows = useThings(team, { kind: OfficeKind, from: "here" });
	const officeRow = officeRows.kind === "ready" ? officeRows.rows[0] : undefined;
	const officeMissing = officeRows.kind === "ready" && officeRows.rows.length === 0;
	const officeHold = useThing(
		OfficeKind,
		team,
		officeRow === undefined ? undefined : idOf(OfficeKind, officeRow),
		NO_READ,
	);
	const [picked, setPicked] = useState<Picked>(null);
	const [openTasks, setOpenTasks] = useState<readonly TaskId[]>([]);
	const [seed, setSeed] = useState<ComposerSeed | null>(null);
	const [pinned, setPinned] = useState<readonly MemberId[]>([]);
	const teams = useSelection(TeamsSelection, { workspace: PI_WORKSPACE });

	// Each member thing's state, held live; rows and holds pair by index.
	const memberParams = useMemo(
		() => (memberRows.kind === "ready" ? memberRows.rows.map((row) => ({ workspace: team, thing: row.thing })) : []),
		[memberRows, team],
	);
	const memberHolds = useHeldEach(MemberKind.contract, memberParams, MEMBER_READ);
	const members = useMemo<MemberView[]>(() => {
		if (memberRows.kind !== "ready") return [];
		const out: MemberView[] = [];
		memberRows.rows.forEach((row, index) => {
			const hold = memberHolds[index];
			if (hold?.kind !== "ready") return;
			const data = hold.held.data;
			out.push({
				id: row.thing as unknown as MemberId,
				name: row.name,
				role: data.role,
				blurb: data.blurb,
				session: data.session,
				assistant: data.assistant,
				order: data.order,
			});
		});
		return out.sort((a, b) => a.order - b.order);
	}, [memberRows, memberHolds]);

	// Each task thing's state, held live.
	const taskParams = useMemo(
		() => (taskRows.kind === "ready" ? taskRows.rows.map((row) => ({ workspace: team, thing: row.thing })) : []),
		[taskRows, team],
	);
	const taskHolds = useHeldEach(TaskKind.contract, taskParams, TASK_READ);
	const tasks = useMemo<TaskView[]>(() => {
		if (taskRows.kind !== "ready") return [];
		const out: TaskView[] = [];
		taskRows.rows.forEach((row, index) => {
			const hold = taskHolds[index];
			if (hold?.kind !== "ready") return;
			const data = hold.held.data;
			out.push({
				id: row.thing as unknown as TaskId,
				title: data.title,
				brief: data.brief,
				member: data.member,
				memberName: data.memberName,
				memberSession: data.memberSession,
				assistantSession: data.assistantSession,
				status: data.status,
				summary: data.summary,
				artifacts: data.artifacts,
				createdAt: data.createdAt,
				updatedAt: data.updatedAt,
			});
		});
		return out.sort((a, b) => b.createdAt - a.createdAt);
	}, [taskRows, taskHolds]);

	// Each member capability configuration, held live.
	const configParams = useMemo(
		() => (configRows.kind === "ready" ? configRows.rows.map((row) => ({ workspace: team, thing: row.thing })) : []),
		[configRows, team],
	);
	const configHolds = useHeldEach(MemberConfigKind.contract, configParams, CONFIG_READ);
	const configs = useMemo<ConfigView[]>(() => {
		if (configRows.kind !== "ready") return [];
		const out: ConfigView[] = [];
		configRows.rows.forEach((row, index) => {
			const hold = configHolds[index];
			if (hold?.kind !== "ready") return;
			const data = hold.held.data;
			out.push({ id: row.thing, member: data.member, toolbox: data.toolbox, knowledge: data.knowledge });
		});
		return out;
	}, [configRows, configHolds]);

	const assistant = members.find((member) => member.assistant);
	const teamName = ws.kind === "ready" ? ws.held.data.info.name : "";

	const pickMember = useCallback(
		(member: MemberView) => {
			if (member.assistant) setPicked(null);
			else setPicked({ kind: "member", member: member.id });
			if (route.value !== "team") route.go("team");
		},
		[route],
	);
	const pickTask = useCallback((task: TaskId) => {
		setOpenTasks((list) => (list.includes(task) ? list : [...list, task]));
		setPicked({ kind: "task", task });
	}, []);
	const openTask = useCallback(
		(task: TaskId) => {
			pickTask(task);
			if (route.value !== "team") route.go("team");
		},
		[pickTask, route],
	);
	const closeTask = useCallback((task: TaskId) => {
		setOpenTasks((list) => list.filter((id) => id !== task));
		setPicked((current) => (current?.kind === "task" && current.task === task ? null : current));
	}, []);
	// The member tab keeps the member picked; from a task tab it goes back to the team assistant's workbench.
	const showMember = useCallback(() => setPicked((current) => (current?.kind === "member" ? current : null)), []);
	const openMember = useCallback(
		(member: MemberId) => {
			setPicked({ kind: "member", member });
			route.go("team");
		},
		[route],
	);
	const goChat = useCallback(
		(text: string) => {
			setSeed({ text, nonce: Date.now() });
			if (route.value !== "team") route.go("team");
		},
		[route],
	);
	// "New" on the Agent Flow screen: back to the team chat with the composer focused, ready for a new request.
	const newTask = useCallback(() => {
		setSeed({ text: "", nonce: Date.now() });
		route.go("team");
	}, [route]);
	const togglePin = useCallback((member: MemberId) => {
		setPinned((list) => (list.includes(member) ? list.filter((id) => id !== member) : [...list, member]));
	}, []);

	const sidebar = (
		<Sidebar
			members={members}
			mode={route.value}
			onAddMember={() => sheet.open("add-member")}
			onMode={(mode) => route.go(mode)}
			onNewTeam={() => sheet.open("new-team")}
			onPickMember={pickMember}
			onTogglePin={togglePin}
			picked={picked}
			pinned={pinned}
			tasks={tasks}
			teamName={teamName}
			teams={teams.kind === "ready" ? teams.rows : []}
		/>
	);

	const sheets = (
		<>
			{sheet.isOpen("new-team") && (
				<SheetFrame title={t("newTeam")} onClose={() => sheet.close()}>
					<NewTeamForm close={sheet.close} />
				</SheetFrame>
			)}
			{sheet.isOpen("add-member") && (
				<SheetFrame title={t("addMember")} onClose={() => sheet.close()}>
					<AddMemberForm close={sheet.close} missing={officeMissing} office={officeHold} team={team} />
				</SheetFrame>
			)}
		</>
	);

	if (route.value !== "team") {
		return (
			<div className={styles.app} data-agent-team={team} data-agent-team-mode={route.value}>
				{sidebar}
				<main className={styles.main}>
					{route.value === "tasks" ? <TasksView onOpen={openTask} tasks={tasks} /> : null}
					{route.value === "artifacts" ? <ArtifactsView onOpen={openTask} tasks={tasks} /> : null}
					{route.value === "flow" ? (
						<FlowView
							members={members}
							onNew={newTask}
							onOpenMember={openMember}
							onOpenTask={openTask}
							tasks={tasks}
						/>
					) : null}
				</main>
				{sheets}
			</div>
		);
	}

	return (
		<div className={styles.app} data-agent-team={team} data-agent-team-mode="team">
			{sidebar}
			<section className={styles.chatPanel} data-agent-team-chat="">
				{assistant === undefined ? (
					<div className={styles.centerNote}>
						<Text>
							{memberRows.kind === "ready" && memberRows.rows.length === 0 ? t("settingUp") : t("noAssistant")}
						</Text>
					</div>
				) : (
					<>
						<div className={styles.chatPillWrap}>
							<div className={styles.chatPill} data-agent-team-chat-pill="">
								<span className={styles.chatPillAvatar} aria-hidden="true">
									<SmartToyIcon />
								</span>
								<span className={styles.chatPillText}>
									<span className={styles.chatPillName}>{assistant.name}</span>
									<span className={styles.chatPillHint}>{t("chatPillHint")}</span>
								</span>
							</div>
						</div>
						<ConversationChat
							className={styles.chatFill}
							key={assistant.session}
							mode="assistant"
							onOpenTask={openTask}
							seed={seed}
							session={assistant.session}
							tasks={tasks}
						/>
					</>
				)}
			</section>
			<Workbench
				configs={configs}
				configsKnown={configRows.kind === "ready"}
				members={members}
				onCloseTask={closeTask}
				onGoChat={goChat}
				onPickTask={pickTask}
				onShowMember={showMember}
				openTasks={openTasks}
				picked={picked}
				tasks={tasks}
				team={team}
				teamName={teamName}
			/>
			{sheets}
		</div>
	);
}
