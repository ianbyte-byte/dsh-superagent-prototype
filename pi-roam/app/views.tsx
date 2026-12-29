// The Agent Team app's three overview screens beside the chat: the task overview, the artifact space and the
// agent flow (how work moves from the person to the team assistant and its members).

import { Text } from "@earendil-works/elanor-react";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useMemo } from "react";
import type { Artifact, MemberId, TaskId } from "../contract.ts";
import { messages } from "../messages.ts";
import { artifactKey, formatClock, statusKey } from "./activity.ts";
import styles from "./agent-team.module.css";
import type { MemberView, TaskView } from "./model.ts";

/** The task overview: every task, newest first, with its status, member and time; a row opens it in the workbench. */
export function TasksView({
	tasks,
	onOpen,
}: {
	readonly tasks: readonly TaskView[];
	readonly onOpen: (task: TaskId) => void;
}) {
	const { t } = useMessages(messages);
	const ordered = useMemo(() => [...tasks].sort((a, b) => b.createdAt - a.createdAt), [tasks]);
	const open = ordered.filter((task) => task.status === "queued" || task.status === "working").length;
	const done = ordered.filter((task) => task.status === "done").length;
	return (
		<div className={styles.page} data-agent-team-tasks="">
			<header className={styles.pageHeader}>
				<h2 className={styles.pageTitle}>{t("navTasks")}</h2>
				{ordered.length > 0 && <p className={styles.pageHint}>{t("tasksSummary", open, done)}</p>}
			</header>
			{ordered.length === 0 ? (
				<p className={styles.emptyText}>{t("noTasks")}</p>
			) : (
				<ul className={styles.taskList}>
					{ordered.map((task) => (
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
					))}
				</ul>
			)}
		</div>
	);
}

/** One artifact in the artifact space: its task, action and path. */
type ArtifactRow = { readonly task: TaskView; readonly artifact: Artifact };

/** The artifact space: every file the team's members created, edited or deleted, newest tasks first. */
export function ArtifactsView({
	tasks,
	onOpen,
}: {
	readonly tasks: readonly TaskView[];
	readonly onOpen: (task: TaskId) => void;
}) {
	const { t } = useMessages(messages);
	const rows = useMemo<ArtifactRow[]>(
		() =>
			[...tasks]
				.sort((a, b) => b.createdAt - a.createdAt)
				.flatMap((task) => task.artifacts.map((artifact) => ({ task, artifact }))),
		[tasks],
	);
	return (
		<div className={styles.page} data-agent-team-artifacts="">
			<header className={styles.pageHeader}>
				<h2 className={styles.pageTitle}>{t("artifactsTitle")}</h2>
				<p className={styles.pageHint}>{t("artifactsHint")}</p>
			</header>
			{rows.length === 0 ? (
				<p className={styles.emptyText}>{t("noArtifacts")}</p>
			) : (
				<ul className={styles.artifactTable}>
					{rows.map(({ task, artifact }, index) => (
						<li key={`${task.id}:${artifact.path}:${index}`}>
							<button
								type="button"
								className={styles.artifactRow}
								data-agent-team-artifact={artifact.path}
								onClick={() => onOpen(task.id)}
							>
								<span className={styles.artifactAction} data-action={artifact.action}>
									{t(artifactKey(artifact.action))}
								</span>
								<code className={styles.artifactPath}>{artifact.path}</code>
								<span className={styles.artifactMeta}>
									{task.memberName} · {task.title}
								</span>
							</button>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}

/** The agent flow: you, the team assistant, and each specialist with its task counts; a member opens its workbench. */
export function FlowView({
	members,
	tasks,
	onOpenMember,
}: {
	readonly members: readonly MemberView[];
	readonly tasks: readonly TaskView[];
	readonly onOpenMember: (member: MemberId) => void;
}) {
	const { t } = useMessages(messages);
	const assistant = members.find((member) => member.assistant);
	const specialists = [...members].filter((member) => !member.assistant).sort((a, b) => a.order - b.order);
	const countFor = (member: MemberId | undefined) =>
		member === undefined ? 0 : tasks.filter((task) => task.member === member).length;
	const workingFor = (member: MemberId) =>
		tasks.filter((task) => task.member === member && (task.status === "working" || task.status === "queued")).length;
	return (
		<div className={styles.page} data-agent-team-flow="">
			<header className={styles.pageHeader}>
				<h2 className={styles.pageTitle}>{t("flowTitle")}</h2>
				<p className={styles.pageHint}>{t("flowHint")}</p>
			</header>
			{tasks.length === 0 && <p className={styles.emptyText}>{t("flowEmpty")}</p>}
			<div className={styles.flow}>
				<div className={styles.flowColumn}>
					<div className={styles.flowNode} data-flow-node="user">
						<span className={styles.flowNodeTitle}>{t("flowYou")}</span>
						<span className={styles.flowNodeHint}>{t("flowYouHint")}</span>
					</div>
				</div>
				<span className={styles.flowArrow} aria-hidden="true">
					→
				</span>
				<div className={styles.flowColumn}>
					<div className={styles.flowNode} data-flow-node="assistant">
						<span className={styles.flowNodeTitle}>{assistant?.name ?? t("kindMember")}</span>
						<span className={styles.flowNodeHint}>{t("flowAssistantHint")}</span>
						<span className={styles.flowCount}>{t("flowTasks", tasks.length)}</span>
					</div>
				</div>
				<span className={styles.flowArrow} aria-hidden="true">
					→
				</span>
				<div className={`${styles.flowColumn} ${styles.flowMembers}`}>
					{specialists.map((member) => (
						<button
							key={member.id}
							type="button"
							className={`${styles.flowNode} ${styles.flowMemberNode}`}
							data-flow-node={member.id}
							onClick={() => onOpenMember(member.id)}
						>
							<span className={styles.flowNodeTitle}>{member.name}</span>
							<span className={styles.flowNodeHint}>{member.role}</span>
							<span className={styles.flowCount}>
								{t("flowTasks", countFor(member.id))}
								{workingFor(member.id) > 0 ? ` · ${t("flowWorking", workingFor(member.id))}` : ""}
							</span>
						</button>
					))}
				</div>
			</div>
			{specialists.length === 0 && <Text>{t("settingUp")}</Text>}
		</div>
	);
}
