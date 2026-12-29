// The Agent Team app's left rail, as the Trae AgentTeam shows it: the team's name and its New team button, the
// three overview screens (tasks, artifacts, agent flow), the pinned team assistant (and any pinned specialists), and
// the agent team with its Create Agent button; each member row carries its icon tile, name (with Super Agent for the
// assistant), time, latest activity line and a pin toggle on hover.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	AddIcon,
	CallSplitIcon,
	ExpandLessIcon,
	ExpandMoreIcon,
	FolderOpenIcon,
	GroupIcon,
	homePath,
	KeepIcon,
	KeepOffIcon,
	KeyboardArrowDownIcon,
	navigate,
	PiMark,
	useLinks,
	useMessages,
	useWorkspace,
	ViewAgendaIcon,
} from "@earendil-works/pi-roam/v1/web";
import type { ComponentType } from "react";
import { useMemo, useState } from "react";
import { AgentTeamApp, type MemberId } from "../contract.ts";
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
	teams,
}: {
	readonly teamName: string;
	/** The teams the person may open, for the brand menu's switcher. */
	readonly teams: readonly { readonly row: string; readonly name: string }[];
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
	const links = useLinks();
	const [menuOpen, setMenuOpen] = useState(false);
	const [collapsed, setCollapsed] = useState<{ readonly pinned: boolean; readonly team: boolean }>({
		pinned: false,
		team: false,
	});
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
				<button
					type="button"
					className={styles.brand}
					title={teamName}
					aria-expanded={menuOpen}
					aria-haspopup="menu"
					data-agent-team-brand=""
					onClick={() => setMenuOpen((value) => !value)}
				>
					<span className={styles.brandTitle}>{teamName === "" ? t("brand") : teamName}</span>
					<KeyboardArrowDownIcon className={styles.brandChevron} />
				</button>
				{menuOpen && (
					<>
						<button
							type="button"
							className={styles.menuBackdrop}
							aria-label={t("close")}
							onClick={() => setMenuOpen(false)}
						/>
						<div className={styles.menu} role="menu" data-agent-team-team-menu="">
							<button
								type="button"
								role="menuitem"
								className={styles.appMenuItem}
								aria-label={t("piHomeHint")}
								data-agent-team-pi-home=""
								onClick={() => {
									setMenuOpen(false);
									navigate(homePath([]));
								}}
							>
								<span className={styles.piMenuIcon} aria-hidden="true">
									<PiMark size={18} />
								</span>
								<span className={styles.menuItemText}>
									<span className={styles.menuItemTitle}>{t("piHome")}</span>
									<span className={styles.menuItemSub}>{t("piHomeHint")}</span>
								</span>
							</button>
							<button
								type="button"
								role="menuitem"
								className={styles.appMenuItem}
								aria-label={t("appHome")}
								data-agent-team-app-home=""
								onClick={() => {
									setMenuOpen(false);
									navigate(homePath([], AgentTeamApp));
								}}
							>
								<span className={styles.appMenuIcon} aria-hidden="true">
									<GroupIcon />
								</span>
								<span className={styles.menuItemText}>
									<span className={styles.menuItemTitle}>{t("app")}</span>
									<span className={styles.menuItemSub}>{t("appHomeHint")}</span>
								</span>
							</button>
							<div className={styles.menuDivider} />
							{teams.map((row) => (
								<button
									key={row.row}
									type="button"
									role="menuitem"
									className={styles.teamMenuItem}
									data-active={row.name === teamName ? "" : undefined}
									data-agent-team-team={row.row}
									onClick={() => {
										setMenuOpen(false);
										links.open({ kind: "workspace", workspace: row.row as WorkspaceId });
									}}
								>
									<span className={styles.menuItemTitle}>{row.name}</span>
									<span className={styles.menuItemSub}>{t("teamMenuHint")}</span>
								</button>
							))}
						</div>
					</>
				)}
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
				<button
					type="button"
					className={styles.sectionToggle}
					aria-expanded={!collapsed.pinned}
					data-agent-team-section="pinned"
					onClick={() => setCollapsed((value) => ({ ...value, pinned: !value.pinned }))}
				>
					{collapsed.pinned ? (
						<ExpandMoreIcon className={styles.sectionChevron} />
					) : (
						<ExpandLessIcon className={styles.sectionChevron} />
					)}
					{t("pinned")}
				</button>
			</div>
			{!collapsed.pinned && (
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
			)}
			<div className={styles.sectionHead}>
				<button
					type="button"
					className={styles.sectionToggle}
					aria-expanded={!collapsed.team}
					data-agent-team-section="team"
					onClick={() => setCollapsed((value) => ({ ...value, team: !value.team }))}
				>
					{collapsed.team ? (
						<ExpandMoreIcon className={styles.sectionChevron} />
					) : (
						<ExpandLessIcon className={styles.sectionChevron} />
					)}
					{t("members")}
				</button>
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
			{!collapsed.team && (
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
			)}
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
	const working = activity?.summary?.run === "busy";
	const line = working
		? `${t("working")}${latest === undefined ? "" : ` · ${latest.title}`}`
		: latest !== undefined
			? `${t(statusKey(latest.status))} · ${latest.title}`
			: member.blurb;
	return (
		<div
			className={styles.memberRow}
			data-active={active ? "" : undefined}
			data-agent-team-member={member.id}
			data-working={working ? "" : undefined}
		>
			<button type="button" className={styles.memberOpen} onClick={onPick}>
				<span className={styles.avatar} data-tone={roleTone(member)} aria-hidden="true">
					<RoleIcon member={member} />
				</span>
				<span className={styles.memberBody}>
					<span className={styles.memberTop}>
						<span className={styles.memberName}>{member.name}</span>
						{member.assistant && <span className={styles.badge}>{t("superAgent")}</span>}
						{working && (
							<span className={styles.memberWorkingDot} data-agent-team-working="" aria-hidden="true" />
						)}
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
					aria-pressed={pinned === true}
					data-agent-team-pin={member.id}
					title={t("pinned")}
					onClick={onTogglePin}
				>
					{pinned === true ? <KeepOffIcon /> : <KeepIcon />}
				</button>
			)}
		</div>
	);
}
