// The Agent Team app's right pane: the team assistant's workbench, a tab per task (newest first) and the selected
// task's brief, result, artifacts, activity figures and its member's live session; or a specialist's own session
// when the reader picks that member.

import { AgentConversation } from "@earendil-works/pi-roam/v1/sessions";
import type { ConversationView } from "@earendil-works/pi-roam/v1/web";
import { useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useMainConversation } from "@earendil-works/pi-roam/v1/web/sessions";
import { useMemo } from "react";
import type { TaskId } from "../contract.ts";
import { messages } from "../messages.ts";
import { artifactKey, countActivity, statusKey } from "./activity.ts";
import styles from "./agent-team.module.css";
import type { MemberView, Picked, TaskView } from "./model.ts";
import { SessionChat } from "./session-chat.tsx";

/** What a task's workbench reads of its member's conversation: the view, for the activity figures. */
const VIEW_READ = ["view"] as const;

/** The right pane: the workbench's title and task tabs, then the selected task's or member's session. */
export function Workbench({
	tasks,
	members,
	picked,
	onPickTask,
}: {
	readonly tasks: readonly TaskView[];
	readonly members: readonly MemberView[];
	readonly picked: Picked;
	readonly onPickTask: (task: TaskId) => void;
}) {
	const { t } = useMessages(messages);
	const ordered = useMemo(() => [...tasks].sort((a, b) => b.createdAt - a.createdAt), [tasks]);
	const pickedTask = picked?.kind === "task" ? ordered.find((task) => task.id === picked.task) : undefined;
	const pickedMember = picked?.kind === "member" ? members.find((member) => member.id === picked.member) : undefined;
	// Nothing picked: the newest task, as Trae's workbench opens on the latest piece of work.
	const shownTask = pickedTask ?? (picked === null ? ordered[0] : undefined);
	return (
		<section className={styles.workbench} data-agent-team-workbench="">
			<header className={styles.workbenchHead}>
				<div className={styles.workbenchTitle}>
					{shownTask !== undefined
						? t("workbench")
						: pickedMember !== undefined
							? t("memberWorkbench", pickedMember.name)
							: t("workbench")}
				</div>
				{ordered.length > 0 && (
					<div className={styles.tabs} role="tablist" aria-label={t("navTasks")}>
						{ordered.map((task) => (
							<button
								key={task.id}
								type="button"
								role="tab"
								aria-selected={shownTask?.id === task.id}
								className={styles.tab}
								data-agent-team-tab={task.id}
								title={`${task.memberName}: ${task.title}`}
								onClick={() => onPickTask(task.id)}
							>
								<span className={styles.tabDot} data-status={task.status} aria-hidden="true" />
								<span className={styles.tabTitle}>{task.title}</span>
							</button>
						))}
					</div>
				)}
			</header>
			<div className={styles.workbenchBody}>
				{shownTask !== undefined ? (
					<TaskWorkbench task={shownTask} />
				) : pickedMember !== undefined ? (
					<MemberWorkbench member={pickedMember} />
				) : (
					<div className={styles.empty}>
						<p>{t("noTaskSelected")}</p>
					</div>
				)}
			</div>
		</section>
	);
}

/** One task's workbench: its brief, status, result, artifacts and activity line over its member's live session. */
function TaskWorkbench({ task }: { readonly task: TaskView }) {
	const { t } = useMessages(messages);
	const mainHold = useMainConversation(task.memberSession);
	const main = mainHold.kind === "ready" ? mainHold.main : undefined;
	const feed = useHeld(
		AgentConversation,
		main === undefined ? undefined : { session: task.memberSession, conversation: main },
		VIEW_READ,
	);
	const view = feed.kind === "ready" ? (feed.held.data.view as ConversationView | null) : null;
	const activity = countActivity(view);
	const total = activity.written + activity.edited + activity.read + activity.commands;
	return (
		<div className={styles.taskPane} data-agent-team-task={task.id}>
			<div className={styles.taskCard}>
				<div className={styles.taskCardTop}>
					<span className={styles.memberName}>{task.memberName}</span>
					<span className={styles.chip} data-status={task.status}>
						{t(statusKey(task.status))}
					</span>
				</div>
				<div className={styles.taskTitle} data-agent-team-task-title="">
					{task.title}
				</div>
				<p className={styles.brief}>{task.brief}</p>
				{task.summary !== "" && (
					<div className={styles.result}>
						<span className={styles.label}>{t("taskResult")}</span>
						<p className={styles.resultText}>{task.summary}</p>
					</div>
				)}
				{task.artifacts.length > 0 && (
					<ul className={styles.artifactList}>
						{task.artifacts.map((artifact, index) => (
							<li key={`${artifact.path}:${index}`} className={styles.artifact}>
								<span className={styles.artifactAction} data-action={artifact.action}>
									{t(artifactKey(artifact.action))}
								</span>
								<code>{artifact.path}</code>
							</li>
						))}
					</ul>
				)}
				{total > 0 && (
					<p className={styles.activity} data-agent-team-activity="">
						{t("activity", activity.written, activity.edited, activity.read, activity.commands)}
					</p>
				)}
			</div>
			<SessionChat className={styles.sessionChat} session={task.memberSession} />
		</div>
	);
}

/** A specialist's workbench: its role and blurb over its live session. */
function MemberWorkbench({ member }: { readonly member: MemberView }) {
	return (
		<div className={styles.taskPane} data-agent-team-member-workbench={member.id}>
			<div className={styles.taskCard}>
				<div className={styles.taskCardTop}>
					<span className={styles.memberName}>{member.name}</span>
					<span className={styles.role}>{member.role}</span>
				</div>
				<p className={styles.brief}>{member.blurb}</p>
			</div>
			<SessionChat className={styles.sessionChat} session={member.session} />
		</div>
	);
}
