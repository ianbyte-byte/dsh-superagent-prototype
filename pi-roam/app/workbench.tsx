// The team room's right pane (the workbench), as the Trae AgentTeam shows it: the tab bar (the member's workbench
// tab and the opened tasks, then the "+" menu), the member's profile card, its four screens (工作详情, 能力配置, 团队规范,
// 电脑) and a task tab with the task's card over its member's live conversation.

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { AgentConversation } from "@earendil-works/pi-roam/v1/sessions";
import type { ConversationView } from "@earendil-works/pi-roam/v1/web";
import {
	AddIcon,
	CloseSmallIcon,
	ComputerIcon,
	useHeld,
	useMessages,
	useWorkspace,
	ViewAgendaIcon,
} from "@earendil-works/pi-roam/v1/web";
import { useMainConversation } from "@earendil-works/pi-roam/v1/web/sessions";
import { useMemo, useState } from "react";
import type { TaskId } from "../contract.ts";
import { messages } from "../messages.ts";
import { AbilityTab } from "./ability.tsx";
import { artifactKey, countActivity, formatClock, statusKey } from "./activity.ts";
import styles from "./agent-team.module.css";
import { ConversationChat } from "./chat.tsx";
import { ComputerTab } from "./computer.tsx";
import { DetailTab } from "./detail.tsx";
import type { ConfigView, MemberView, Picked, SubTab, TaskView } from "./model.ts";
import { NormsTab } from "./norms.tsx";
import { RoleIcon, roleTone } from "./role-icon.tsx";

/** The member workbench's four screens, in the order the tabs show them. */
const SUB_TABS: readonly {
	readonly id: SubTab;
	readonly key: "tabDetail" | "tabAbility" | "tabNorms" | "tabComputer";
}[] = [
	{ id: "detail", key: "tabDetail" },
	{ id: "ability", key: "tabAbility" },
	{ id: "norms", key: "tabNorms" },
	{ id: "computer", key: "tabComputer" },
];

/** The right pane: its tab bar over the member's workbench or the selected task's tab. */
export function Workbench({
	team,
	teamName,
	members,
	tasks,
	configs,
	configsKnown,
	picked,
	openTasks,
	onPickTask,
	onCloseTask,
	onShowMember,
	onGoChat,
}: {
	readonly team: WorkspaceId;
	readonly teamName: string;
	readonly members: readonly MemberView[];
	readonly tasks: readonly TaskView[];
	readonly configs: readonly ConfigView[];
	/** The team's capability configuration list has answered (so a missing config is truly missing). */
	readonly configsKnown: boolean;
	readonly picked: Picked;
	readonly openTasks: readonly TaskId[];
	readonly onPickTask: (task: TaskId) => void;
	readonly onCloseTask: (task: TaskId) => void;
	readonly onShowMember: () => void;
	readonly onGoChat: (text: string) => void;
}) {
	const { t } = useMessages(messages);
	const [subTab, setSubTab] = useState<SubTab>("detail");
	const [plusOpen, setPlusOpen] = useState(false);
	const selectedTask = picked?.kind === "task" ? tasks.find((task) => task.id === picked.task) : undefined;
	const selectedMember = picked?.kind === "member" ? members.find((member) => member.id === picked.member) : undefined;
	const member = selectedMember ?? members.find((candidate) => candidate.assistant);
	const orderedTasks = useMemo(() => [...tasks].sort((a, b) => b.createdAt - a.createdAt), [tasks]);
	const tabs = openTasks
		.map((id) => orderedTasks.find((task) => task.id === id))
		.filter((task): task is TaskView => task !== undefined);
	const memberLabel =
		member === undefined ? t("workbench") : member.assistant ? t("workbench") : t("memberWorkbench", member.name);
	return (
		<section className={styles.workbench} data-agent-team-workbench="">
			<header className={styles.wbBar}>
				<button
					type="button"
					className={styles.wbTab}
					data-active={selectedTask === undefined ? "" : undefined}
					data-agent-team-wb-tab="member"
					onClick={onShowMember}
				>
					<ViewAgendaIcon />
					<span className={styles.wbTabTitle}>{memberLabel}</span>
				</button>
				{tabs.map((task) => (
					<span
						key={task.id}
						className={styles.wbTabWrap}
						data-active={selectedTask?.id === task.id ? "" : undefined}
					>
						<button
							type="button"
							className={styles.wbTab}
							data-active={selectedTask?.id === task.id ? "" : undefined}
							data-agent-team-wb-tab={task.id}
							title={`${task.memberName}: ${task.title}`}
							onClick={() => onPickTask(task.id)}
						>
							<span className={styles.wbTabTitle}>{task.title}</span>
						</button>
						<button
							type="button"
							className={styles.wbTabClose}
							aria-label={t("close")}
							onClick={() => onCloseTask(task.id)}
						>
							<CloseSmallIcon />
						</button>
					</span>
				))}
				<div className={styles.wbPlusWrap}>
					<button
						type="button"
						className={styles.wbPlus}
						aria-label={t("openTask")}
						title={t("openTask")}
						data-agent-team-wb-plus=""
						onClick={() => setPlusOpen((value) => !value)}
					>
						<AddIcon />
					</button>
					{plusOpen && (
						<>
							<button
								type="button"
								className={styles.menuBackdrop}
								aria-label={t("close")}
								onClick={() => setPlusOpen(false)}
							/>
							<div className={styles.menu} role="menu">
								{orderedTasks.length === 0 ? (
									<div className={styles.menuEmpty}>{t("noTasks")}</div>
								) : (
									orderedTasks.map((task) => (
										<button
											key={task.id}
											type="button"
											role="menuitem"
											className={styles.menuItem}
											onClick={() => {
												setPlusOpen(false);
												onPickTask(task.id);
											}}
										>
											{task.memberName}: {task.title}
										</button>
									))
								)}
							</div>
						</>
					)}
				</div>
			</header>
			<div className={styles.wbBody}>
				{selectedTask !== undefined ? (
					<TaskTab task={selectedTask} />
				) : member === undefined ? (
					<div className={styles.empty}>
						<p>{t("settingUp")}</p>
					</div>
				) : (
					<div className={styles.memberPane} data-agent-team-member-wb={member.id}>
						<ProfileCard member={member} teamName={teamName} />
						<div className={styles.subTabs} role="tablist" aria-label={t("workbench")}>
							{SUB_TABS.map((tab) => (
								<button
									key={tab.id}
									type="button"
									role="tab"
									aria-selected={subTab === tab.id}
									className={styles.subTab}
									data-active={subTab === tab.id ? "" : undefined}
									data-agent-team-subtab={tab.id}
									onClick={() => setSubTab(tab.id)}
								>
									<span>{t(tab.key)}</span>
								</button>
							))}
						</div>
						<div className={styles.subBody}>
							{subTab === "detail" ? (
								<DetailTab member={member} onOpenTask={onPickTask} tasks={tasks} team={team} />
							) : null}
							{subTab === "ability" ? (
								<AbilityTab
									config={configs.find((config) => config.member === member.id)}
									configKnown={configsKnown}
									member={member}
									onGoChat={onGoChat}
									team={team}
								/>
							) : null}
							{subTab === "norms" ? <NormsTab onGoChat={onGoChat} team={team} /> : null}
							{subTab === "computer" ? <ComputerTab member={member} team={team} /> : null}
						</div>
					</div>
				)}
			</div>
		</section>
	);
}

/** The member's profile card at the top of its workbench: portrait, name with its run dot, team handle and session link. */
function ProfileCard({ member, teamName }: { readonly member: MemberView; readonly teamName: string }) {
	const { t } = useMessages(messages);
	const hold = useWorkspace(member.session, ["activity"]);
	const run = hold.kind === "ready" ? hold.held.data.activity.summary?.run : undefined;
	const working = run === "busy";
	return (
		<div className={styles.identity}>
			<div className={styles.profileCard} data-agent-team-profile={member.id}>
				<div className={styles.profileMain}>
					<div className={styles.profilePortrait} data-tone={roleTone(member)} aria-hidden="true">
						<RoleIcon member={member} />
					</div>
					<div className={styles.profileInfo}>
						<div className={styles.profileName}>
							{member.name}
							<span className={styles.onlineDot} data-working={working ? "" : undefined} aria-hidden="true" />
						</div>
						<div className={styles.profileTeam}>@ {teamName}</div>
					</div>
				</div>
				<div className={styles.profileFoot}>
					<ComputerIcon />
					<span>
						{t("sessionConnected")} · {working ? t("working") : t("connected")}
					</span>
				</div>
			</div>
		</div>
	);
}

/** What a task tab reads of its member's conversation: the view, for the activity figures. */
const VIEW_READ = ["view"] as const;

/** One task's tab: its card (status, brief, result, artifacts, activity figures) over its member's live conversation. */
function TaskTab({ task }: { readonly task: TaskView }) {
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
					<span className={styles.taskTime}>{formatClock(task.updatedAt)}</span>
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
			<ConversationChat
				className={styles.taskChat}
				key={task.memberSession}
				mode="member"
				session={task.memberSession}
			/>
		</div>
	);
}
