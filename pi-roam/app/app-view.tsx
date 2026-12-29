// The Agent Team app: at home its teams list and a New team form; in a team workspace the three-pane team room —
// the rail, the team assistant's chat and the workbench — or one of the three overview screens (tasks, artifacts,
// agent flow). It holds the team's members and tasks live and keeps what is picked in its own state.

import { Button, ButtonLink, Input, Stack, Text } from "@earendil-works/elanor-react";
import { PI_WORKSPACE, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	AppCannotShow,
	type AppProps,
	ErrorLine,
	GroupIcon,
	type MakeState,
	NotAvailable,
	SheetFrame,
	useAction,
	useHeldEach,
	useLinks,
	useMessages,
	useSelection,
	useSheet,
	useThings,
	useWorkspace,
	type ViewRoute,
} from "@earendil-works/pi-roam/v1/web";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
	AgentTeamApp,
	type MemberId,
	MemberKind,
	type TaskId,
	TaskKind,
	Team,
	type TeamInput,
	TeamsSelection,
} from "../contract.ts";
import { messages } from "../messages.ts";
import styles from "./agent-team.module.css";
import type { MemberView, Picked, TaskView } from "./model.ts";
import type { TeamMode } from "./route.ts";
import { SessionChat } from "./session-chat.tsx";
import { Sidebar } from "./sidebar.tsx";
import { TeamMake } from "./team-make.tsx";
import { ArtifactsView, FlowView, TasksView } from "./views.tsx";
import { Workbench } from "./workbench.tsx";

/** What a member's hold reads: its whole state. */
const MEMBER_READ = ["role", "blurb", "session", "assistant", "order"] as const;

/** What a task's hold reads: its whole state. */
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
				<Button data-agent-team-new onClick={() => sheet.open("new-team")}>
					{t("newTeam")}
				</Button>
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

/** The New team sheet's form: the name and the team's make form; a make opens the new team in the app. */
function NewTeamForm({ close }: { readonly close: () => void }) {
	const { t } = useMessages(messages);
	const links = useLinks();
	const action = useAction();
	// The Pi workspace's real id: session models, nearest defaults and the folder picker are asked at a place, not at
	// the `PI_WORKSPACE` sentinel (`""`).
	const place = useWorkspace(PI_WORKSPACE, ["info"]);
	const parent = place.kind === "ready" ? place.held.data.info.workspace : undefined;
	const [name, setName] = useState(t("defaultTeamName"));
	const [state, setState] = useState<MakeState<TeamInput>>({ kind: "waiting" });
	// Whether this opening is still shown: false once its sheet closed (Back unmounts the form).
	const shown = useRef(false);
	useEffect(() => {
		shown.current = true;
		return () => {
			shown.current = false;
		};
	}, []);
	const make = place.kind === "ready" ? place.held.can.make : undefined;
	const create = async () => {
		if (make === undefined || state.kind !== "ready") return;
		const made = await action.run((ctx) =>
			make.makeWorkspace({ kind: Team.name, name: name.trim() || t("defaultTeamName"), input: state.input }, ctx),
		);
		if (made.kind !== "done" || !shown.current) return;
		links.open({ kind: "workspace", workspace: made.value.workspace });
		close();
	};
	return (
		<Stack gap="small">
			<Input
				aria-label={t("teamName")}
				data-agent-team-name
				disabled={action.pending}
				onChange={(event) => setName(event.currentTarget.value)}
				value={name}
			/>
			{parent === undefined ? (
				<Text>{t("loading")}</Text>
			) : (
				<TeamMake blocked={action.pending} onState={setState} workspace={parent} />
			)}
			<Button
				data-agent-team-create
				disabled={make === undefined || state.kind !== "ready" || name.trim() === ""}
				hierarchy="primary"
				onClick={create}
				pending={action.pending}
			>
				{action.pending ? t("creating") : t("createTeam")}
			</Button>
			<ErrorLine text={action.error} />
		</Stack>
	);
}

/** A team workspace: the rail, the chat or overview screen, and the workbench. */
function TeamApp({ team, route }: { readonly team: WorkspaceId; readonly route: ViewRoute<TeamMode> }) {
	const { t } = useMessages(messages);
	const ws = useWorkspace(team, ["info"]);
	const memberRows = useThings(team, { kind: MemberKind, from: "here" });
	const taskRows = useThings(team, { kind: TaskKind, from: "here" });
	const [picked, setPicked] = useState<Picked>(null);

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

	const assistant = members.find((member) => member.assistant);
	const teamName = ws.kind === "ready" ? ws.held.data.info.name : "";

	const pickMember = useCallback(
		(member: MemberView) => {
			if (member.assistant) {
				setPicked(null);
				if (route.value !== "team") route.go("team");
				return;
			}
			setPicked({ kind: "member", member: member.id });
			if (route.value !== "team") route.go("team");
		},
		[route],
	);
	const pickTask = useCallback(
		(task: TaskId) => {
			setPicked({ kind: "task", task });
			if (route.value !== "team") route.go("team");
		},
		[route],
	);
	const openTask = useCallback(
		(task: TaskId) => {
			setPicked({ kind: "task", task });
			route.go("team");
		},
		[route],
	);
	const openMember = useCallback(
		(member: MemberId) => {
			setPicked({ kind: "member", member });
			route.go("team");
		},
		[route],
	);

	const sidebar = (
		<Sidebar
			members={members}
			mode={route.value}
			onMode={(mode) => route.go(mode)}
			onPickMember={pickMember}
			picked={picked}
			tasks={tasks}
			teamName={teamName}
		/>
	);

	if (route.value !== "team") {
		return (
			<div className={styles.app} data-agent-team={team} data-agent-team-mode={route.value}>
				{sidebar}
				<main className={styles.main}>
					{route.value === "tasks" ? <TasksView onOpen={openTask} tasks={tasks} /> : null}
					{route.value === "artifacts" ? <ArtifactsView onOpen={openTask} tasks={tasks} /> : null}
					{route.value === "flow" ? <FlowView members={members} onOpenMember={openMember} tasks={tasks} /> : null}
				</main>
			</div>
		);
	}

	return (
		<div className={styles.app} data-agent-team={team} data-agent-team-mode="team">
			{sidebar}
			<section className={styles.chatColumn} data-agent-team-chat="">
				{assistant === undefined ? (
					<div className={styles.centerNote}>
						<Text>
							{memberRows.kind === "ready" && memberRows.rows.length === 0 ? t("settingUp") : t("noAssistant")}
						</Text>
					</div>
				) : (
					<>
						<header className={styles.chatHeader}>
							<span className={styles.avatar} data-assistant="" aria-hidden="true">
								{assistant.name.slice(0, 1)}
							</span>
							<div className={styles.chatTitleBlock}>
								<span className={styles.chatTitle}>{assistant.name}</span>
								<span className={styles.chatSubtitle}>{assistant.role}</span>
							</div>
							<span className={styles.badge}>{t("superAgent")}</span>
						</header>
						<SessionChat className={styles.sessionChat} session={assistant.session} />
					</>
				)}
			</section>
			<Workbench members={members} onPickTask={pickTask} picked={picked} tasks={tasks} />
		</div>
	);
}
