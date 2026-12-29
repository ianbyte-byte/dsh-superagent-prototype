// The Agent Team app's left rail, as the Trae AgentTeam shows it: the team's name and its New team button, the
// three overview screens (tasks, artifacts, agent flow), the pinned team assistant (and any pinned specialists), and
// the agent team with its Create Agent button; each member row carries its icon tile, name (with Super Agent for the
// assistant), time, latest activity line and a pin toggle on hover.

import {
	AddIcon,
	CallSplitIcon,
	ExpandLessIcon,
	FolderOpenIcon,
	KeepIcon,
	KeepOffIcon,
	KeyboardArrowDownIcon,
	useMessages,
	useWorkspace,
	ViewAgendaIcon,
} from "@earendil-works/pi-roam/v1/web";
import type { ComponentType } from "react";
import { useMemo } from "react";
import type { MemberId } from "../contract.ts";
import { messages } from "../messages.ts";
import { formatClock, statusKey } from "./activity.ts";
import styles from "./agent-team.module.css";
import type { MemberView, Picked, TaskView } from "./model.ts";
import { RoleIcon, roleTone } from "./role-icon.tsx";
import type { TeamMode } from "./route.ts";

type NavKey = "navTasks" | "navArtifacts" | "navFlow";

const NAV: readonly { readonly mode: TeamMode; readonly key: NavKey; readonly Icon: ComponentType }[] = [
	{ mode: "tasks", key: "navTasks", Icon: ViewAgendaIcon },
	{ mode: "artifacts", key: "navArtifacts", Icon: FolderOpenIcon },
	{ mode: "flow", key: "navFlow", Icon: CallSplitIcon },
];

/** The left rail: the team's name, navigation, pinned agents and the agent team. */
export function Sidebar({
	teamName,
	mode,
	onMode,
	members,
	tasks,
	picked,
	onPickMember,
	onNewTeam,
	onAddMember,
	pinned,
	onTogglePin,
}: {
	readonly teamName: string;
	readonly mode: TeamMode;
	readonly onMode: (mode: TeamMode) => void;
	readonly members: readonly MemberView[];
	readonly tasks: readonly TaskView[];
	readonly picked: Picked;
	readonly onPickMember: (member: MemberView) => void;
	readonly onNewTeam: () => void;
	readonly onAddMember: () => void;
	readonly pinned: readonly MemberId[];
	readonly onTogglePin: (member: MemberId) => void;
}) {
	const { t } = useMessages(messages);
	const assistant = members.find((member) => member.assistant);
	const specialists = useMemo(
		() => members.filter((member) => !member.assistant).sort((a, b) => a.order - b.order),
		[members],
	);
	const pinnedSpecialists = useMemo(
		() => pinned.flatMap((id) => specialists.filter((member) => member.id === id)),
		[pinned, specialists],
	);
	const teamSpecialists = useMemo(
		() => specialists.filter((member) => !pinned.includes(member.id)),
		[pinned, specialists],
	);
	// Each member's newest task, for its line and time in the list.
	const latest = useMemo(() => {
		const map = new Map<string, TaskView>();
		for (const task of [...tasks].sort((a, b) => b.createdAt - a.createdAt)) {
			if (!map.has(task.member)) map.set(task.member, task);
		}
		return map;
	}, [tasks]);
	const isActive = (member: MemberView) =>
		mode === "team" &&
		(member.assistant
			? picked === null || (picked.kind === "member" && picked.member === member.id)
			: picked?.kind === "member" && picked.member === member.id);
	return (
		<aside className={styles.sidebar} data-agent-team-sidebar="">
			<div className={styles.sideTop}>
				<button type="button" className={styles.brand} title={teamName} onClick={() => onMode("team")}>
					<span className={styles.brandTitle}>{t("brand")}</span>
					<KeyboardArrowDownIcon className={styles.brandChevron} />
				</button>
				<button
					type="button"
					className={styles.newTeamBtn}
					aria-label={t("newTeam")}
					title={t("newTeam")}
					data-agent-team-new=""
					onClick={onNewTeam}
				>
					<AddIcon />
				</button>
			</div>
			<nav className={styles.nav} aria-label={t("app")}>
				{NAV.map(({ mode: target, key, Icon }) => (
					<button
						key={target}
						type="button"
						className={styles.navItem}
						data-active={mode === target ? "" : undefined}
						data-agent-team-nav={target}
						onClick={() => onMode(target)}
					>
						<Icon />
						<span>{t(key)}</span>
					</button>
				))}
			</nav>
			<div className={styles.sectionHead}>
				<span className={styles.sectionLabel}>
					<ExpandLessIcon className={styles.sectionChevron} />
					{t("pinned")}
				</span>
			</div>
			<div className={styles.members}>
				{assistant === undefined ? null : (
					<MemberRow
						active={isActive(assistant)}
						latest={latest.get(assistant.id)}
						member={assistant}
						onPick={() => onPickMember(assistant)}
					/>
				)}
				{pinnedSpecialists.map((member) => (
					<MemberRow
						key={member.id}
						active={isActive(member)}
						latest={latest.get(member.id)}
						member={member}
						onPick={() => onPickMember(member)}
						onTogglePin={() => onTogglePin(member.id)}
						pinned
					/>
				))}
			</div>
			<div className={styles.sectionHead}>
				<span className={styles.sectionLabel}>
					<ExpandLessIcon className={styles.sectionChevron} />
					{t("members")}
				</span>
				<button
					type="button"
					className={styles.addMemberBtn}
					aria-label={t("addMember")}
					title={t("addMember")}
					data-agent-team-add-member=""
					onClick={onAddMember}
				>
					<AddIcon />
				</button>
			</div>
			<div className={styles.members}>
				{teamSpecialists.map((member) => (
					<MemberRow
						key={member.id}
						active={isActive(member)}
						latest={latest.get(member.id)}
						member={member}
						onPick={() => onPickMember(member)}
						onTogglePin={() => onTogglePin(member.id)}
						pinned={false}
					/>
				))}
			</div>
		</aside>
	);
}

/** One member row: its icon tile, name (with Super Agent for the assistant), time, latest activity line and pin toggle. */
function MemberRow({
	member,
	latest,
	active,
	pinned,
	onPick,
	onTogglePin,
}: {
	readonly member: MemberView;
	readonly latest: TaskView | undefined;
	readonly active: boolean;
	readonly pinned?: boolean | undefined;
	readonly onPick: () => void;
	readonly onTogglePin?: (() => void) | undefined;
}) {
	const { t } = useMessages(messages);
	// The session's row facts: its main conversation's run kind (busy while it works).
	const hold = useWorkspace(member.session, ["activity"]);
	const activity = hold.kind === "ready" ? hold.held.data.activity : undefined;
	const time =
		latest !== undefined
			? formatClock(latest.updatedAt)
			: activity !== undefined
				? formatClock(activity.touchedAt)
				: "";
	const line = latest !== undefined ? `${t(statusKey(latest.status))} · ${latest.title}` : member.blurb;
	return (
		<div className={styles.memberRow} data-active={active ? "" : undefined} data-agent-team-member={member.id}>
			<button type="button" className={styles.memberOpen} onClick={onPick}>
				<span className={styles.avatar} data-tone={roleTone(member)} aria-hidden="true">
					<RoleIcon member={member} />
				</span>
				<span className={styles.memberBody}>
					<span className={styles.memberTop}>
						<span className={styles.memberName}>{member.name}</span>
						{member.assistant && <span className={styles.badge}>{t("superAgent")}</span>}
						<span className={styles.memberTime}>{time}</span>
					</span>
					<span className={styles.memberLine}>{line}</span>
				</span>
			</button>
			{onTogglePin === undefined ? null : (
				<button
					type="button"
					className={styles.pinBtn}
					aria-label={t("pinned")}
					title={t("pinned")}
					onClick={onTogglePin}
				>
					{pinned === true ? <KeepOffIcon /> : <KeepIcon />}
				</button>
			)}
		</div>
	);
}
