// The three overview screens beside the chat, as the Trae AgentTeam shows them: the task overview as a board of
// columns (in progress, completed, blocked, failed), the artifact space as a grid of cards, and the Agent Flow screen
// with its empty state and a flow card per task (the team assistant → its member).

import { lastName } from "@earendil-works/pi-roam/v1";
import {
	AddIcon,
	DescriptionIcon,
	ErrorIcon,
	HistoryIcon,
	InfoIcon,
	MoreHorizIcon,
	RefreshIcon,
	SearchIcon,
	SmartToyIcon,
	StopCircleIcon,
	TaskAltIcon,
	useMessages,
	ViewAgendaIcon,
	ViewColumn2Icon,
} from "@earendil-works/pi-roam/v1/web";
import { useMemo, useState } from "react";
import type { Artifact, MemberId, TaskId, TaskStatus } from "../contract.ts";
import { messages } from "../messages.ts";
import { artifactKey, formatClock, statusKey } from "./activity.ts";
import styles from "./agent-team.module.css";
import { Dropdown } from "./dropdown.tsx";
import type { MemberView, TaskView } from "./model.ts";
import { RoleIcon } from "./role-icon.tsx";

/** The statuses of each board column. */
const COLUMNS: readonly {
	readonly id: string;
	readonly key: "taskColActive" | "taskColDone" | "taskColBlocked" | "taskColFailed";
	readonly statuses: readonly TaskStatus[];
	readonly tone: "info" | "positive" | "neutral" | "negative";
}[] = [
	{ id: "active", key: "taskColActive", statuses: ["queued", "working"], tone: "info" },
	{ id: "done", key: "taskColDone", statuses: ["done"], tone: "positive" },
	{ id: "blocked", key: "taskColBlocked", statuses: ["blocked"], tone: "neutral" },
	{ id: "failed", key: "taskColFailed", statuses: ["failed"], tone: "negative" },
];

/** A task's time as the board shows it: "Today 18:34", "Yesterday 09:10", or "12-28 18:04" for older days. */
function taskTime(at: number, today: string, yesterday: string): string {
	const date = new Date(at);
	const now = new Date();
	const sameDay = (a: Date, b: Date) =>
		a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
	if (sameDay(date, now)) return `${today} ${formatClock(at)}`;
	const before = new Date(now);
	before.setDate(now.getDate() - 1);
	if (sameDay(date, before)) return `${yesterday} ${formatClock(at)}`;
	return `${date.getMonth() + 1}-${date.getDate()} ${formatClock(at)}`;
}

/** The icon of a board column's header, as the Trae board shows beside the status. */
function ColumnIcon({ tone }: { readonly tone: "info" | "positive" | "neutral" | "negative" }) {
	if (tone === "info") return <RefreshIcon />;
	if (tone === "positive") return <TaskAltIcon />;
	if (tone === "neutral") return <StopCircleIcon />;
	return <ErrorIcon />;
}

/** The task overview: the board (or the list) of tasks, filtered by status and a search, newest first. */
export function TasksView({
	tasks,
	onOpen,
}: {
	readonly tasks: readonly TaskView[];
	readonly onOpen: (task: TaskId) => void;
}) {
	const { t } = useMessages(messages);
	const [tab, setTab] = useState<"mine" | "shared">("mine");
	const [status, setStatus] = useState<"all" | TaskStatus>("all");
	const [query, setQuery] = useState("");
	const [view, setView] = useState<"board" | "list">("board");
	const ordered = useMemo(() => [...tasks].sort((a, b) => b.updatedAt - a.updatedAt), [tasks]);
	const filtered = useMemo(() => {
		const needle = query.trim().toLowerCase();
		return ordered.filter(
			(task) =>
				(status === "all" || task.status === status) &&
				(needle === "" || `${task.title} ${task.memberName} ${task.summary}`.toLowerCase().includes(needle)),
		);
	}, [ordered, status, query]);
	const statusLabel = status === "all" ? t("filterAllStatus") : t(statusKey(status));
	const statusOptions = [
		{ value: "all", label: t("filterAllStatus") },
		{ value: "queued", label: t("statusQueued") },
		{ value: "working", label: t("statusWorking") },
		{ value: "done", label: t("statusDone") },
		{ value: "blocked", label: t("statusBlocked") },
		{ value: "failed", label: t("statusFailed") },
	];
	return (
		<div className={styles.page} data-agent-team-tasks="">
			<header className={styles.pageHead}>
				<h2 className={styles.pageTitle}>{t("navTasks")}</h2>
			</header>
			<div className={styles.pageBar}>
				<div className={styles.pageTabs}>
					<button
						type="button"
						className={styles.pageTab}
						data-active={tab === "mine" ? "" : undefined}
						data-agent-team-page-tab="mine"
						onClick={() => setTab("mine")}
					>
						{t("filterMine")}
					</button>
					<button
						type="button"
						className={styles.pageTab}
						data-active={tab === "shared" ? "" : undefined}
						data-agent-team-page-tab="shared"
						onClick={() => setTab("shared")}
					>
						{t("tabsShared")}
					</button>
				</div>
				{tab === "mine" && (
					<div className={styles.pageTools}>
						<Dropdown
							closeLabel={t("close")}
							data="status"
							label={statusLabel}
							onPick={(value) => setStatus(value as "all" | TaskStatus)}
							options={statusOptions}
						/>
						<label className={styles.searchBox}>
							<SearchIcon />
							<input
								aria-label={t("searchTasks")}
								data-agent-team-search="tasks"
								onChange={(event) => setQuery(event.currentTarget.value)}
								placeholder={t("searchTasks")}
								value={query}
							/>
						</label>
						<div className={styles.viewToggle}>
							<button
								type="button"
								aria-label={t("viewBoard")}
								data-active={view === "board" ? "" : undefined}
								data-agent-team-view="board"
								data-labeled=""
								title={t("viewBoard")}
								onClick={() => setView("board")}
							>
								<ViewColumn2Icon />
								<span>{t("viewBoard")}</span>
							</button>
							<button
								type="button"
								aria-label={t("viewList")}
								data-active={view === "list" ? "" : undefined}
								data-agent-team-view="list"
								title={t("viewList")}
								onClick={() => setView("list")}
							>
								<ViewAgendaIcon />
							</button>
						</div>
					</div>
				)}
			</div>
			{tab === "shared" ? (
				<div className={styles.pageEmpty}>
					<span className={styles.emptyStateIcon} aria-hidden="true">
						<ViewAgendaIcon />
					</span>
					<span>{t("sharedEmpty")}</span>
				</div>
			) : view === "board" ? (
				<div className={styles.board}>
					{COLUMNS.map((column) => {
						const list = filtered.filter((task) => column.statuses.includes(task.status));
						return (
							<section key={column.id} className={styles.column} data-agent-team-column={column.id}>
								<header className={styles.columnHead} data-tone={column.tone}>
									<span className={styles.columnLabel}>
										<ColumnIcon tone={column.tone} />
										{t(column.key)}
									</span>
									{list.length > 0 && <span className={styles.columnCount}>{list.length}</span>}
								</header>
								{list.length === 0 ? (
									<div className={styles.columnEmpty}>
										<span className={styles.emptyStateIcon} aria-hidden="true">
											<ViewAgendaIcon />
										</span>
										<span>{t("noContent")}</span>
									</div>
								) : (
									<ul className={styles.columnList}>
										{list.map((task) => (
											<li key={task.id}>
												<button
													type="button"
													className={styles.boardCard}
													data-agent-team-task-row={task.id}
													onClick={() => onOpen(task.id)}
												>
													<span className={styles.boardCardTitle}>{task.title}</span>
													<span className={styles.boardCardTime}>
														<HistoryIcon /> {taskTime(task.updatedAt, t("today"), t("yesterday"))}
													</span>
													<span className={styles.boardCardFoot}>
														<span className={styles.boardCardMember}>
															<span className={styles.boardCardAvatar} aria-hidden="true">
																<SmartToyIcon />
															</span>
															{task.memberName}
														</span>
														<span className={styles.boardCardCount}>
															{t("artifactCount", task.artifacts.length)}
														</span>
													</span>
												</button>
											</li>
										))}
									</ul>
								)}
							</section>
						);
					})}
				</div>
			) : (
				<ul className={styles.taskList}>
					{filtered.length === 0 ? (
						<li className={styles.pageEmpty}>
							<span className={styles.emptyStateIcon} aria-hidden="true">
								<ViewAgendaIcon />
							</span>
							<span>{t("noContent")}</span>
						</li>
					) : (
						filtered.map((task) => (
							<li key={task.id}>
								<button
									type="button"
									className={styles.taskRow}
									data-agent-team-task-row={task.id}
									onClick={() => onOpen(task.id)}
								>
									<span className={styles.chip} data-status={task.status}>
										{t(statusKey(task.status))}
									</span>
									<span className={styles.taskRowBody}>
										<span className={styles.taskRowTitle}>{task.title}</span>
										<span className={styles.taskRowMeta}>
											{task.memberName}
											{task.summary !== "" ? ` · ${task.summary}` : ""}
										</span>
									</span>
									<span className={styles.time}>{formatClock(task.updatedAt)}</span>
								</button>
							</li>
						))
					)}
				</ul>
			)}
		</div>
	);
}

/** One artifact in the artifact space: its task, action and path. */
type ArtifactRow = { readonly task: TaskView; readonly artifact: Artifact };

/** The artifact kind of a path: a document, code, or anything else. */
function artifactKindOf(path: string): "doc" | "code" | "other" {
	const name = lastName(path).toLowerCase();
	if (/\.(md|markdown|txt|pdf|doc|docx|ppt|pptx|drawio)$/.test(name)) return "doc";
	if (/\.(ts|tsx|js|jsx|mjs|cjs|py|go|rs|java|kt|swift|json|ya?ml|toml|css|scss|html|vue|sh|sql)$/.test(name)) {
		return "code";
	}
	return "other";
}

/** The artifact space: a grid of cards for the files the team's members created, edited or deleted. */
export function ArtifactsView({
	tasks,
	onOpen,
}: {
	readonly tasks: readonly TaskView[];
	readonly onOpen: (task: TaskId) => void;
}) {
	const { t } = useMessages(messages);
	const [tab, setTab] = useState<"mine" | "shared">("mine");
	const [kind, setKind] = useState<"all" | "doc" | "code" | "other">("all");
	const [query, setQuery] = useState("");
	const rows = useMemo<ArtifactRow[]>(
		() =>
			[...tasks]
				.sort((a, b) => b.updatedAt - a.updatedAt)
				.flatMap((task) => task.artifacts.map((artifact) => ({ task, artifact }))),
		[tasks],
	);
	const filtered = useMemo(() => {
		const needle = query.trim().toLowerCase();
		return rows.filter(
			({ artifact }) =>
				(kind === "all" || artifactKindOf(artifact.path) === kind) &&
				(needle === "" || lastName(artifact.path).toLowerCase().includes(needle)),
		);
	}, [rows, kind, query]);
	const kinds: readonly {
		readonly id: "all" | "doc" | "code" | "other";
		readonly key: "artifactKindAll" | "artifactKindDoc" | "artifactKindCode" | "artifactKindOther";
	}[] = [
		{ id: "all", key: "artifactKindAll" },
		{ id: "doc", key: "artifactKindDoc" },
		{ id: "code", key: "artifactKindCode" },
		{ id: "other", key: "artifactKindOther" },
	];
	return (
		<div className={styles.page} data-agent-team-artifacts="">
			<header className={styles.pageHead}>
				<h2 className={styles.pageTitle}>
					{t("artifactsTitle")} <InfoIcon className={styles.infoIcon} />
				</h2>
			</header>
			<div className={styles.pageBar}>
				<div className={styles.pageTabs}>
					<button
						type="button"
						className={styles.pageTab}
						data-active={tab === "mine" ? "" : undefined}
						data-agent-team-page-tab="mine"
						onClick={() => setTab("mine")}
					>
						{t("filterCreated")}
					</button>
					<button
						type="button"
						className={styles.pageTab}
						data-active={tab === "shared" ? "" : undefined}
						data-agent-team-page-tab="shared"
						onClick={() => setTab("shared")}
					>
						{t("tabsShared")}
					</button>
				</div>
				{tab === "mine" && (
					<div className={styles.pageTools}>
						<div className={styles.chipGroup}>
							{kinds.map((item) => (
								<button
									key={item.id}
									type="button"
									className={styles.filterChip}
									data-active={kind === item.id ? "" : undefined}
									data-agent-team-kind={item.id}
									onClick={() => setKind(item.id)}
								>
									{t(item.key)}
								</button>
							))}
						</div>
						<label className={styles.searchBox}>
							<SearchIcon />
							<input
								aria-label={t("searchArtifacts")}
								data-agent-team-search="artifacts"
								onChange={(event) => setQuery(event.currentTarget.value)}
								placeholder={t("searchArtifacts")}
								value={query}
							/>
						</label>
					</div>
				)}
			</div>
			{tab === "shared" ? (
				<div className={styles.pageEmpty}>
					<span className={styles.emptyStateIcon} aria-hidden="true">
						<DescriptionIcon />
					</span>
					<span>{t("sharedEmpty")}</span>
				</div>
			) : filtered.length === 0 ? (
				<div className={styles.pageEmpty}>
					<span className={styles.emptyStateIcon} aria-hidden="true">
						<DescriptionIcon />
					</span>
					<span>{rows.length === 0 ? t("noArtifacts") : t("noContent")}</span>
					{rows.length === 0 && <span className={styles.pageEmptyHint}>{t("noArtifactsHint")}</span>}
				</div>
			) : (
				<div className={styles.artifactGrid}>
					{filtered.map(({ task, artifact }, index) => {
						const kindOf = artifactKindOf(artifact.path);
						return (
							<button
								key={`${task.id}:${artifact.path}:${index}`}
								type="button"
								className={styles.artifactCard}
								data-agent-team-artifact={artifact.path}
								onClick={() => onOpen(task.id)}
							>
								<span className={styles.artifactPreview} data-kind={kindOf}>
									<span className={styles.artifactGlyph} aria-hidden="true">
										{kindOf === "code" ? <ViewColumn2Icon /> : <DescriptionIcon />}
									</span>
								</span>
								<span className={styles.artifactFoot}>
									<span className={styles.artifactFootIcon} data-kind={kindOf} aria-hidden="true">
										{kindOf === "code" ? <ViewColumn2Icon /> : <DescriptionIcon />}
									</span>
									<span className={styles.artifactFootBody}>
										<span className={styles.artifactName}>{lastName(artifact.path)}</span>
										<span className={styles.artifactTime}>
											{formatClock(task.updatedAt)} · {task.memberName} · {t(artifactKey(artifact.action))}
										</span>
									</span>
									<span className={styles.artifactMore} aria-hidden="true">
										<MoreHorizIcon />
									</span>
								</span>
							</button>
						);
					})}
				</div>
			)}
		</div>
	);
}

/** The agent flow screen: an empty state like Trae's, or one flow card per task (the team assistant → its member). */
export function FlowView({
	members,
	tasks,
	onOpenMember,
	onOpenTask,
	onNew,
}: {
	readonly members: readonly MemberView[];
	readonly tasks: readonly TaskView[];
	readonly onOpenMember: (member: MemberId) => void;
	readonly onOpenTask: (task: TaskId) => void;
	readonly onNew: () => void;
}) {
	const { t } = useMessages(messages);
	const [tab, setTab] = useState<"all" | "mine" | "shared">("all");
	const assistant = members.find((member) => member.assistant);
	const specialists = [...members].filter((member) => !member.assistant).sort((a, b) => a.order - b.order);
	const ordered = useMemo(() => [...tasks].sort((a, b) => b.updatedAt - a.updatedAt), [tasks]);
	return (
		<div className={styles.page} data-agent-team-flow="">
			<header className={styles.pageHead}>
				<h2 className={styles.pageTitle}>
					{t("flowTitle")} <InfoIcon className={styles.infoIcon} />
				</h2>
				<button type="button" className={styles.primaryBtn} data-agent-team-flow-new="" onClick={onNew}>
					<AddIcon /> {t("newFlow")}
				</button>
			</header>
			<div className={styles.pageBar}>
				<div className={styles.pageTabs}>
					<button
						type="button"
						className={styles.pageTab}
						data-active={tab === "all" ? "" : undefined}
						data-agent-team-flow-tab="all"
						onClick={() => setTab("all")}
					>
						{t("filterAllStatus")}
					</button>
					<button
						type="button"
						className={styles.pageTab}
						data-active={tab === "mine" ? "" : undefined}
						data-agent-team-flow-tab="mine"
						onClick={() => setTab("mine")}
					>
						{t("filterCreated")}
					</button>
					<button
						type="button"
						className={styles.pageTab}
						data-active={tab === "shared" ? "" : undefined}
						data-agent-team-flow-tab="shared"
						onClick={() => setTab("shared")}
					>
						{t("tabsShared")}
					</button>
				</div>
			</div>
			{tab === "shared" ? (
				<div className={styles.pageEmpty}>
					<span className={styles.emptyStateIcon} aria-hidden="true">
						<ViewAgendaIcon />
					</span>
					<span>{t("sharedEmpty")}</span>
				</div>
			) : ordered.length === 0 ? (
				<div className={styles.flowEmpty}>
					<div className={styles.flowArt} aria-hidden="true">
						<svg
							aria-hidden="true"
							className={styles.flowArtLinks}
							preserveAspectRatio="none"
							viewBox="0 0 400 164"
						>
							<path d="M192 82 C 212 82, 218 52, 250 52" />
							<path d="M192 82 C 212 82, 218 112, 250 112" />
							<circle cx="206" cy="82" r="3" />
						</svg>
						<div className={styles.flowArtNode}>
							<span className={styles.flowArtIcon} data-tone="information">
								<SmartToyIcon />
							</span>
							<span className={styles.flowArtText}>
								<b>{assistant?.name ?? t("kindMember")}</b>
								<small>@ {assistant?.role ?? t("superAgent")}</small>
							</span>
						</div>
						<div className={styles.flowArtBranches}>
							{specialists.slice(0, 2).map((member) => (
								<div key={member.id} className={styles.flowArtNode}>
									<span className={styles.flowArtIcon} data-tone="neutral">
										<RoleIcon member={member} />
									</span>
									<span className={styles.flowArtText}>
										<b>{member.name}</b>
										<small>@ {member.role}</small>
									</span>
								</div>
							))}
						</div>
					</div>
					<h3 className={styles.flowEmptyTitle}>{t("flowEmptyTitle")}</h3>
					<p className={styles.flowEmptyDesc}>{t("flowEmptyDesc")}</p>
					<button type="button" className={styles.flowNewBtn} data-agent-team-flow-new="" onClick={onNew}>
						<AddIcon /> {t("newFlow")}
					</button>
				</div>
			) : (
				<div className={styles.flowList}>
					{ordered.map((task) => {
						const member = specialists.find((candidate) => candidate.id === task.member);
						return (
							<div key={task.id} className={styles.flowCard} data-agent-team-flow-task={task.id}>
								<div className={styles.flowChain}>
									<span className={styles.flowChip}>
										<SmartToyIcon /> {assistant?.name ?? t("workbench")}
									</span>
									<span className={styles.flowArrow} aria-hidden="true">
										→
									</span>
									<button
										type="button"
										className={styles.flowChip}
										data-agent-team-flow-member={task.member}
										onClick={() => onOpenMember(task.member)}
									>
										<RoleIcon member={member ?? { name: task.memberName, assistant: false }} />{" "}
										{task.memberName}
									</button>
								</div>
								<button
									type="button"
									className={styles.flowTaskTitle}
									data-agent-team-flow-task-open={task.id}
									onClick={() => onOpenTask(task.id)}
								>
									{task.title}
								</button>
								<div className={styles.flowTaskMeta}>
									<span className={styles.chip} data-status={task.status}>
										{t(statusKey(task.status))}
									</span>
									<span className={styles.time}>{formatClock(task.updatedAt)}</span>
								</div>
							</div>
						);
					})}
				</div>
			)}
		</div>
	);
}
