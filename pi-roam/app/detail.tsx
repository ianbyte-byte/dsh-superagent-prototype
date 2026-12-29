// The member workbench's Details tab (工作详情), as the Trae AgentTeam shows it: the "由我发起" filter over the recent
// tasks (with the Auto sort at the heading's end) and the recent artifacts (with "展开全部"). A task or an artifact
// opens the task's own tab in the workbench.

import { lastName } from "@earendil-works/pi-roam/v1";
import { DescriptionIcon, ExpandMoreIcon, TaskAltIcon, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useMemo, useState } from "react";
import type { TaskId } from "../contract.ts";
import { messages } from "../messages.ts";
import styles from "./agent-team.module.css";
import { Dropdown } from "./dropdown.tsx";
import type { MemberView, TaskView } from "./model.ts";

/** How many artifacts show before "Show all". */
const ARTIFACTS_SHOWN = 5;

/** The Details tab: the member's recent tasks and the artifacts of those tasks. */
export function DetailTab({
	member,
	tasks,
	onOpenTask,
}: {
	readonly member: MemberView;
	readonly tasks: readonly TaskView[];
	readonly onOpenTask: (task: TaskId) => void;
}) {
	const { t } = useMessages(messages);
	const [filter, setFilter] = useState<"mine" | "all">("mine");
	const [sort, setSort] = useState<"auto" | "created">("auto");
	const [showAll, setShowAll] = useState(false);
	const scoped = useMemo(
		() => (member.assistant ? tasks : tasks.filter((task) => task.member === member.id)),
		[member, tasks],
	);
	const shown = useMemo(() => {
		const list = filter === "all" ? tasks : scoped;
		return [...list].sort((a, b) => (sort === "auto" ? b.updatedAt - a.updatedAt : b.createdAt - a.createdAt));
	}, [filter, sort, tasks, scoped]);
	const artifacts = useMemo(
		() => shown.flatMap((task) => task.artifacts.map((artifact) => ({ task, artifact }))),
		[shown],
	);
	const visible = showAll ? artifacts : artifacts.slice(0, ARTIFACTS_SHOWN);
	return (
		<div className={styles.tabPane} data-agent-team-detail="">
			<div className={styles.filterRow}>
				<Dropdown
					closeLabel={t("close")}
					data="filter"
					label={filter === "mine" ? t("filterMine") : t("filterAll")}
					onPick={(value) => setFilter(value === "all" ? "all" : "mine")}
					options={[
						{ value: "mine", label: t("filterMine") },
						{ value: "all", label: t("filterAll") },
					]}
				/>
			</div>
			<section className={styles.section}>
				<div className={styles.sectionHeadRow}>
					<h3 className={styles.sectionTitle}>{t("recentTasks")}</h3>
					<Dropdown
						closeLabel={t("close")}
						data="sort"
						label={sort === "auto" ? t("auto") : t("sortCreated")}
						onPick={(value) => setSort(value === "created" ? "created" : "auto")}
						options={[
							{ value: "auto", label: `${t("auto")} · ${t("sortUpdated")}` },
							{ value: "created", label: t("sortCreated") },
						]}
					/>
				</div>
				{shown.length === 0 ? (
					<div className={styles.emptyState}>
						<span className={styles.emptyStateIcon} aria-hidden="true">
							<TaskAltIcon />
						</span>
						<div className={styles.emptyStateTitle}>{t("noTasks")}</div>
						<div className={styles.emptyStateHint}>{t("noTasksHint")}</div>
					</div>
				) : (
					<ul className={styles.recentList}>
						{shown.map((task) => (
							<li key={task.id}>
								<button
									type="button"
									className={styles.recentRow}
									data-agent-team-recent-task={task.id}
									onClick={() => onOpenTask(task.id)}
								>
									<span className={styles.recentIcon} aria-hidden="true">
										<TaskAltIcon />
									</span>
									<span className={styles.recentName}>{task.title}</span>
									{task.status === "working" || task.status === "queued" ? (
										<span className={styles.blueDot} aria-hidden="true" />
									) : null}
								</button>
							</li>
						))}
					</ul>
				)}
			</section>
			<section className={styles.section}>
				<div className={styles.sectionHeadRow}>
					<h3 className={styles.sectionTitle}>{t("recentArtifacts")}</h3>
				</div>
				{artifacts.length === 0 ? (
					<div className={styles.emptyState}>
						<span className={styles.emptyStateIcon} aria-hidden="true">
							<DescriptionIcon />
						</span>
						<div className={styles.emptyStateTitle}>{t("noArtifacts")}</div>
						<div className={styles.emptyStateHint}>{t("noArtifactsHint")}</div>
					</div>
				) : (
					<>
						<ul className={styles.recentList}>
							{visible.map(({ task, artifact }, index) => (
								<li key={`${task.id}:${artifact.path}:${index}`}>
									<button
										type="button"
										className={styles.recentRow}
										data-agent-team-recent-artifact={artifact.path}
										onClick={() => onOpenTask(task.id)}
									>
										<span className={styles.recentIcon} aria-hidden="true">
											<DescriptionIcon />
										</span>
										<span className={styles.recentName}>{lastName(artifact.path)}</span>
									</button>
								</li>
							))}
						</ul>
						{artifacts.length > ARTIFACTS_SHOWN && (
							<button type="button" className={styles.moreLink} onClick={() => setShowAll((value) => !value)}>
								<ExpandMoreIcon />
								{showAll ? t("collapseAll") : t("expandAll")}
							</button>
						)}
					</>
				)}
			</section>
		</div>
	);
}
