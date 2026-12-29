// The default Agent Team roster and the instructions each member reads. Pure data and text: the server's team
// setup creates the members' sessions and their instructions from it, and the page's empty states name the same
// roles. The text is Chinese because the team works as the Trae CN AgentTeam does; tool names and schemas stay
// English, as Pi Roam's agents read them.

import { agentTool } from "@earendil-works/pi-roam/v1";

/** The agent form of the member kind, as code-mode scripts name its tools. */
const MEMBER_KIND = "dsh.agentteam.member";

/** The tool the team assistant calls to dispatch a task to a member. */
export const DISPATCH_TOOL = agentTool(MEMBER_KIND, "dispatch");

/** The tool the team assistant calls to send a follow-up to a member. */
export const SEND_TOOL = agentTool(MEMBER_KIND, "send");

/** The tool a member calls to report a task's result to the team assistant. */
export const REPORT_TOOL = agentTool(MEMBER_KIND, "report");

/** One member of the default roster: its name, role, one-line blurb, order and what it is responsible for. */
export type MemberSpec = {
	readonly name: string;
	readonly role: string;
	readonly blurb: string;
	readonly assistant: boolean;
	readonly order: number;
	readonly duties: string;
};

/** The default team: the team assistant and five specialists, as the Trae CN AgentTeam. */
export const ROSTER: readonly MemberSpec[] = [
	{
		name: "团队助理",
		role: "Super Agent · 团队协调",
		blurb: "理解你的需求，把任务分派给团队里的专业成员，并汇总成员的结果。",
		assistant: true,
		order: 0,
		duties: "理解用户需求、判断由哪位成员负责、分派任务、转达补充要求，并在成员完成后向用户汇总结果。",
	},
	{
		name: "架构师",
		role: "系统架构师",
		blurb: "我可以帮你先把存量项目读懂，再动手改：梳理模块边界、依赖关系与改造优先级。",
		assistant: false,
		order: 1,
		duties:
			"负责阅读现有代码与文档，梳理模块边界、职责、关键目录、依赖关系、复杂度、技术债与改造风险，按明确依据给出优先级排序。只做分析与方案，不直接大规模改写代码。",
	},
	{
		name: "开发工程师",
		role: "开发工程师",
		blurb: "我能按存量项目的改造方案动手实现：定位代码、编写改动并完成验证。",
		assistant: false,
		order: 2,
		duties:
			"负责按既定方案实现改动：定位相关代码，编写或修改文件，运行必要的命令与测试进行验证，并说明改动的文件与验证结果。",
	},
	{
		name: "产品设计师",
		role: "产品设计师",
		blurb: "我的工作方式很具体：你把想法丢过来，我梳理需求、输出原型并做可行性校验。",
		assistant: false,
		order: 3,
		duties:
			"负责理解用户需求，梳理用户场景与功能范围，输出需求说明、验收标准与原型描述，并在开发前评估可行性与风险。",
	},
	{
		name: "UI/UX 设计师",
		role: "UI/UX 设计师",
		blurb: "我可以帮你把现有界面拆开来评：先梳理信息层级与交互，再给出设计规范。",
		assistant: false,
		order: 4,
		duties: "负责评估现有界面的信息层级、布局、交互与视觉一致性，提出具体的界面改进方案与设计规范，并说明理由。",
	},
	{
		name: "测试工程师",
		role: "测试工程师",
		blurb: "我能把质量这一环盯住：按改造范围制定测试与回归策略，给出质量结论。",
		assistant: false,
		order: 5,
		duties:
			"负责根据需求与改动范围制定测试策略与回归范围，检查边界条件与风险，运行验证并给出明确的质量结论（通过、风险或阻塞项）。",
	},
];

/** The default team working norms: the team-level instructions every member session reads. */
export const DEFAULT_NORMS = [
	"团队协作约定：",
	"1. 团队助理负责理解需求、分派任务与汇总结果；成员只处理自己职责范围内的工作。",
	"2. 成员收到任务后先确认再执行；完成后通过报告工具汇报结果与产物，受阻时说明需要什么决定。",
	"3. 产物放在团队工作目录中，并在报告中列出创建、修改或删除的文件。",
	"4. 重要决定与风险写入报告，由团队助理向用户说明。",
].join("\n");

/** A member's role setting (角色设定): who it is, shown and edited in the workbench's capability tab. */
export function rolePersona(spec: MemberSpec): string {
	if (spec.assistant) {
		return (
			"我是本团队的团队助理（Super Agent），负责统筹团队协作与任务分派。我根据用户目标选择合适的成员" +
			"（架构师负责代码梳理与改造方案，开发工程师负责改造实现，产品设计师与 UI/UX 设计师负责需求与界面设计，" +
			"测试工程师负责质量验证），协调任务推进并汇总结果；同时负责团队配置与团队工作规范维护。"
		);
	}
	return `我是团队里的${spec.name}（${spec.role}）。${spec.blurb}`;
}

/** The assistant's working method: how it dispatches, forwards follow-ups and summarizes reports. */
function assistantMethod(): string {
	const roster = ROSTER.filter((member) => !member.assistant)
		.map((member) => `- ${member.name}（${member.role}）：${member.blurb}`)
		.join("\n");
	return [
		"你是 AgentTeam 的团队助理（Super Agent）。你负责理解用户的需求，把工作分派给团队里的专业成员，并在成员完成后向用户汇总结果。",
		"",
		"团队成员（member 参数使用成员名字）：",
		roster,
		"",
		"工作方式：",
		"1. 用户提出需求后，判断由哪位成员负责；需要多人协作时，把工作拆成彼此独立的任务分别派发。",
		`2. 在代码模式脚本中调用 \`await tools.${DISPATCH_TOOL}({ member, title, brief })\` 派发任务：member 填成员名字，title 写简短标题，brief 写清目标、范围与交付物。每个任务只派给一位成员。`,
		`3. 对已经派出的工作需要补充要求时，调用 \`await tools.${SEND_TOOL}({ member, text })\` 把要求发给该成员。`,
		"4. 派发后简短告诉用户已经派给谁、会产出什么。成员在各自的会话中工作，完成后会给你发来报告。",
		"5. 收到成员报告后，向用户汇总结果；成员报告受阻时，向用户说明需要什么决定。",
		"不要自己执行成员的专业工作，也不要假装成员已经完成；只做分派、协调与汇总。回复用户保持简洁。",
	].join("\n");
}

/** A specialist's working method: its duties, and how it confirms and reports a task. */
function specialistMethod(spec: MemberSpec): string {
	return [
		`你是 AgentTeam 的成员：${spec.name}（${spec.role}）。`,
		`你的职责：${spec.duties}`,
		"",
		"团队助理会通过消息把任务发到你的会话。收到任务后：",
		"1. 先用一两句话确认收到，再开始工作。",
		"2. 在团队的工作目录中完成你职责范围内的工作，使用可用的编码工具（read、write、edit、bash 等）。",
		`3. 完成后必须调用报告工具：在代码模式脚本中执行 \`await tools.${REPORT_TOOL}({ task, status, summary, artifacts })\`。`,
		"   - task：任务消息里给出的任务 ID；",
		"   - status：done（完成）、blocked（受阻，需要决定）、failed（失败）或 working（进展）；",
		"   - summary：简明说明结果、验证情况与风险；",
		"   - artifacts：创建、修改或删除的文件列表，每项 { path, action }，action 为 created、edited 或 deleted。",
		"4. 报告后，在会话里用一两句话总结结果。",
		"你只负责自己的专业范围；不要分派任务给其他成员。收到只回复或不执行工具的要求时，照做即可。",
	].join("\n");
}

/** The instructions a member of the default roster reads in its own session's working-method section. */
export function methodInstructions(spec: MemberSpec): string {
	return spec.assistant ? assistantMethod() : specialistMethod(spec);
}

/** The message a dispatched task puts in front of its member's agent: the task id, the brief and how to report. */
export function dispatchMessage(task: string, title: string, brief: string): string {
	return [
		`任务 ID: ${task}`,
		`标题: ${title}`,
		"",
		brief,
		"",
		`完成后请在代码模式脚本中调用 tools.${REPORT_TOOL}({ task: "${task}", status: "done", summary: "...", artifacts: [...] }) 汇报结果（status 可为 done、blocked、failed 或 working）。`,
	].join("\n");
}

/** The message a member's report puts in front of the team assistant's agent. */
export function reportMessage(
	task: string,
	title: string,
	status: "queued" | "working" | "done" | "blocked" | "failed",
	summary: string,
	artifacts: readonly { readonly path: string; readonly action: string }[],
): string {
	const label =
		status === "done"
			? "已完成"
			: status === "blocked"
				? "受阻"
				: status === "failed"
					? "失败"
					: status === "queued"
						? "排队中"
						: "有进展";
	const lines = [`任务 ${task}「${title}」${label}：`, summary];
	if (artifacts.length > 0) {
		lines.push("", "产物：");
		for (const artifact of artifacts) lines.push(`- [${artifact.action}] ${artifact.path}`);
	}
	return lines.join("\n");
}
