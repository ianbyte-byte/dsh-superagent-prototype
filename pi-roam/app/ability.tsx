// The member workbench's Capabilities tab (能力配置): the role setting (the member session's "角色设定" instructions
// thing, editable in place), the toolbox and the knowledge base (items of the member's capability configuration thing,
// which the worker facet renders into that member's prompt), and the "chat" banner that seeds the team assistant's
// composer.

import { Button, Input, Stack, TextArea } from "@earendil-works/elanor-react";
import { type IdOf, idOf, uuidv7, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { InstructionsKind } from "@earendil-works/pi-roam/v1/prompt";
import {
	AddIcon,
	AutoAwesomeIcon,
	BoltIcon,
	BuildIcon,
	ChatBubbleIcon,
	CloseSmallIcon,
	DescriptionIcon,
	EditIcon,
	ErrorLine,
	type Hold,
	LinkIcon,
	MenuBookIcon,
	PlugConnectIcon,
	SettingsEthernetIcon,
	SheetFrame,
	useAction,
	useMakeIn,
	useMessages,
	useSheet,
	useThing,
	useThings,
} from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import {
	type KnowledgeItem,
	type KnowledgeKind,
	MemberConfigKind,
	type ToolboxItem,
	type ToolId,
	type ToolKind,
} from "../contract.ts";
import { messages } from "../messages.ts";
import { ROSTER, rolePersona } from "../roster.ts";
import styles from "./agent-team.module.css";
import type { ConfigView, MemberView } from "./model.ts";

/** What a capability configuration's hold reads. */
const CONFIG_READ = ["member", "toolbox", "knowledge"] as const;

type ConfigHold = Hold<typeof MemberConfigKind.contract, typeof CONFIG_READ>;

/** The default role setting of a member whose session has no "角色设定" instructions thing yet. */
function fallbackRole(member: MemberView): string {
	const spec = ROSTER.find((candidate) => candidate.name === member.name) ?? {
		name: member.name,
		role: member.role,
		blurb: member.blurb,
		assistant: member.assistant,
		order: member.order,
		duties: "",
	};
	return rolePersona(spec);
}

/** The Capabilities tab: role setting, toolbox and knowledge base. */
export function AbilityTab({
	team,
	member,
	config,
	configKnown,
	onGoChat,
}: {
	readonly team: WorkspaceId;
	readonly member: MemberView;
	readonly config: ConfigView | undefined;
	/** The team's capability configuration list has answered (a missing config is truly missing, not loading). */
	readonly configKnown: boolean;
	readonly onGoChat: (text: string) => void;
}) {
	const { t } = useMessages(messages);
	const sheet = useSheet();
	const makeIn = useMakeIn();
	// The role setting: the member session's own "角色设定" instructions thing (the first one there for an older team).
	const instructions = useThings(member.session, { kind: InstructionsKind, from: "here" });
	const roleRow =
		instructions.kind === "ready"
			? (instructions.rows.find((row) => row.name === "角色设定") ?? instructions.rows[0])
			: undefined;
	const roleThing = roleRow === undefined ? undefined : idOf(InstructionsKind, roleRow);
	const roleHold = useThing(InstructionsKind, member.session, roleThing, ["text"]);
	const roleText = roleHold.kind === "ready" ? roleHold.held.data.text : fallbackRole(member);
	const roleAction = useAction();
	const [editingRole, setEditingRole] = useState(false);
	const [roleDraft, setRoleDraft] = useState("");
	// The role setting can be saved by editing its instructions thing, or by making one when the session has none yet
	// (never while the thing or the list is still loading, which would make a duplicate).
	const roleMissing = instructions.kind === "ready" && roleRow === undefined;
	const roleEdit = roleHold.kind === "ready" ? roleHold.held.can.edit : undefined;
	const roleCanSave = roleEdit !== undefined || roleMissing;
	const saveRole = async () => {
		const text = roleDraft.trim();
		if (text === "" || !roleCanSave) return;
		const result =
			roleEdit !== undefined
				? await roleAction.run((ctx) => roleEdit.set({ text }, ctx))
				: await roleAction.run((ctx) =>
						makeIn(member.session, InstructionsKind, { name: "角色设定", input: { text } }, ctx),
					);
		if (result.kind === "done") setEditingRole(false);
	};

	// The capability configuration: the config thing's state and its edit methods.
	// The id came from a MemberConfigKind list row; cast to its brand here, where the hold takes it.
	const configHold = useThing(
		MemberConfigKind,
		team,
		config?.id as IdOf<typeof MemberConfigKind> | undefined,
		CONFIG_READ,
	);
	const editConfig = configHold.kind === "ready" ? configHold.held.can.edit : undefined;
	// Making a configuration is only right when the list answered and this member truly has none.
	const configMissing = config === undefined && configKnown;
	const configEditable = editConfig !== undefined || configMissing;
	const toolbox = config?.toolbox ?? [];
	const knowledge = config?.knowledge ?? [];
	const removeAction = useAction();
	const removeTool = (item: ToolboxItem) => {
		if (editConfig === undefined) return;
		void removeAction.run((ctx) => editConfig.removeTool({ id: item.id }, ctx));
	};
	const removeKnowledge = (item: KnowledgeItem) => {
		if (editConfig === undefined) return;
		void removeAction.run((ctx) => editConfig.removeKnowledge({ id: item.id }, ctx));
	};

	return (
		<div className={styles.tabPane} data-agent-team-ability="">
			<div className={styles.banner}>
				<AutoAwesomeIcon />
				<span className={styles.bannerText}>{t("bannerAbility")}</span>
				<button
					type="button"
					className={styles.goChatBtn}
					data-agent-team-go-chat="ability"
					onClick={() => onGoChat(t("seedAbility", member.name))}
				>
					<ChatBubbleIcon /> {t("goChat")}
				</button>
			</div>

			<section className={styles.block}>
				<div className={styles.blockHead}>
					<h3 className={styles.blockTitle}>{t("roleSetting")}</h3>
					{editingRole || !roleCanSave ? null : (
						<button
							type="button"
							className={styles.editBtn}
							data-agent-team-edit-role=""
							onClick={() => {
								setRoleDraft(roleText);
								setEditingRole(true);
							}}
						>
							<EditIcon /> {t("edit")}
						</button>
					)}
				</div>
				{editingRole ? (
					<div className={styles.editArea}>
						<TextArea
							aria-label={t("roleSetting")}
							data-agent-team-role-input=""
							disabled={roleAction.pending}
							placeholder={t("roleEditPlaceholder")}
							onChange={(event) => setRoleDraft(event.currentTarget.value)}
							rows={5}
							value={roleDraft}
						/>
						<div className={styles.editActions}>
							<button type="button" className={styles.ghostBtn} onClick={() => setEditingRole(false)}>
								{t("cancel")}
							</button>
							<button
								type="button"
								className={styles.primaryBtn}
								data-agent-team-save-role=""
								disabled={roleDraft.trim() === "" || !roleCanSave || roleAction.pending}
								onClick={() => void saveRole()}
							>
								{t("save")}
							</button>
						</div>
						<ErrorLine text={roleAction.error} />
					</div>
				) : (
					<p className={styles.blockText} data-agent-team-role-text="">
						{roleText}
					</p>
				)}
			</section>

			<section className={styles.block}>
				<div className={styles.blockHead}>
					<h3 className={styles.blockTitle}>{t("toolbox")}</h3>
					{toolbox.length > 0 && configEditable && (
						<button
							type="button"
							className={styles.editBtn}
							data-agent-team-add-tool=""
							onClick={() => sheet.open("add-tool")}
						>
							<AddIcon /> {t("add")}
						</button>
					)}
				</div>
				{toolbox.length === 0 ? (
					<div className={styles.emptyState}>
						<span className={styles.emptyStateIcon} aria-hidden="true">
							<BuildIcon />
						</span>
						<div className={styles.emptyStateTitle}>{t("toolboxEmptyTitle")}</div>
						<div className={styles.emptyStateHint}>{t("toolboxEmptyHint")}</div>
						{configEditable && (
							<button
								type="button"
								className={styles.outlineBtn}
								data-agent-team-add-tool=""
								onClick={() => sheet.open("add-tool")}
							>
								<AddIcon /> {t("add")}
							</button>
						)}
					</div>
				) : (
					<ul className={styles.itemList}>
						{toolbox.map((item) => (
							<li key={item.id} className={styles.itemRow} data-agent-team-tool={item.name}>
								<span className={styles.itemIcon} aria-hidden="true">
									{toolIcon(item.kind)}
								</span>
								<span className={styles.itemBody}>
									<span className={styles.itemName}>
										{item.name} <span className={styles.itemKind}>{t(toolKindKey(item.kind))}</span>
									</span>
									{item.detail !== "" && <span className={styles.itemDetail}>{item.detail}</span>}
								</span>
								{editConfig === undefined ? null : (
									<button
										type="button"
										className={styles.removeBtn}
										aria-label={t("remove")}
										data-agent-team-remove-tool={item.name}
										onClick={() => removeTool(item)}
									>
										<CloseSmallIcon />
									</button>
								)}
							</li>
						))}
					</ul>
				)}
				<ErrorLine text={removeAction.error} />
			</section>

			<section className={styles.block}>
				<div className={styles.blockHead}>
					<h3 className={styles.blockTitle}>{t("knowledge")}</h3>
					{knowledge.length > 0 && configEditable && (
						<button
							type="button"
							className={styles.editBtn}
							data-agent-team-add-knowledge=""
							onClick={() => sheet.open("add-knowledge")}
						>
							<AddIcon /> {t("add")}
						</button>
					)}
				</div>
				{knowledge.length === 0 ? (
					<div className={styles.emptyState}>
						<span className={styles.emptyStateIcon} aria-hidden="true">
							<MenuBookIcon />
						</span>
						<div className={styles.emptyStateTitle}>{t("knowledgeEmptyTitle")}</div>
						<div className={styles.emptyStateHint}>{t("knowledgeEmptyHint")}</div>
						{configEditable && (
							<button
								type="button"
								className={styles.outlineBtn}
								data-agent-team-add-knowledge=""
								onClick={() => sheet.open("add-knowledge")}
							>
								<AddIcon /> {t("add")}
							</button>
						)}
					</div>
				) : (
					<ul className={styles.itemList}>
						{knowledge.map((item) => (
							<li key={item.id} className={styles.itemRow} data-agent-team-knowledge={item.title}>
								<span className={styles.itemIcon} aria-hidden="true">
									{item.kind === "file" ? <DescriptionIcon /> : <LinkIcon />}
								</span>
								<span className={styles.itemBody}>
									<span className={styles.itemName}>
										{item.title}{" "}
										<span className={styles.itemKind}>
											{t(item.kind === "file" ? "knowledgeKindFile" : "knowledgeKindLink")}
										</span>
									</span>
									<span className={styles.itemDetail}>{item.target}</span>
								</span>
								{editConfig === undefined ? null : (
									<button
										type="button"
										className={styles.removeBtn}
										aria-label={t("remove")}
										data-agent-team-remove-knowledge={item.title}
										onClick={() => removeKnowledge(item)}
									>
										<CloseSmallIcon />
									</button>
								)}
							</li>
						))}
					</ul>
				)}
			</section>

			{sheet.isOpen("add-tool") && (
				<SheetFrame title={t("toolbox")} onClose={() => sheet.close()}>
					<AddToolForm
						allowCreate={configMissing}
						close={sheet.close}
						configHold={configHold}
						member={member}
						team={team}
					/>
				</SheetFrame>
			)}
			{sheet.isOpen("add-knowledge") && (
				<SheetFrame title={t("knowledge")} onClose={() => sheet.close()}>
					<AddKnowledgeForm
						allowCreate={configMissing}
						close={sheet.close}
						configHold={configHold}
						member={member}
						team={team}
					/>
				</SheetFrame>
			)}
		</div>
	);
}

/** The toolbox item's icon by kind. */
function toolIcon(kind: ToolKind) {
	return kind === "plugin" ? <PlugConnectIcon /> : kind === "skill" ? <BoltIcon /> : <SettingsEthernetIcon />;
}

/** The toolbox kind's message key. */
function toolKindKey(kind: ToolKind): "toolKindPlugin" | "toolKindSkill" | "toolKindMcp" {
	return kind === "plugin" ? "toolKindPlugin" : kind === "skill" ? "toolKindSkill" : "toolKindMcp";
}

/** The sheet's form for one toolbox item: its kind, name and description. */
function AddToolForm({
	team,
	member,
	configHold,
	allowCreate,
	close,
}: {
	readonly team: WorkspaceId;
	readonly member: MemberView;
	readonly configHold: ConfigHold;
	/** The member has no configuration yet (the list answered): adding makes it. */
	readonly allowCreate: boolean;
	readonly close: () => void;
}) {
	const { t } = useMessages(messages);
	const makeIn = useMakeIn();
	const action = useAction();
	const [kind, setKind] = useState<ToolKind>("skill");
	const [name, setName] = useState("");
	const [detail, setDetail] = useState("");
	const edit = configHold.kind === "ready" ? configHold.held.can.edit : undefined;
	const canSubmit = edit !== undefined || allowCreate;
	const submit = async () => {
		const trimmed = name.trim();
		if (trimmed === "" || !canSubmit) return;
		const detailText = detail.trim();
		const result =
			edit !== undefined
				? await action.run((ctx) => edit.addTool({ kind, name: trimmed, detail: detailText }, ctx))
				: await action.run((ctx) =>
						makeIn(
							team,
							MemberConfigKind,
							{
								name: `${member.name} · 能力配置`,
								input: {
									member: member.id,
									session: member.session,
									toolbox: [{ id: uuidv7() as ToolId, kind, name: trimmed, detail: detailText }],
									knowledge: [],
								},
							},
							ctx,
						),
					);
		if (result.kind === "done") close();
	};
	return (
		<Stack gap="small">
			<div className={styles.kindPicker}>
				{(["plugin", "skill", "mcp"] as const).map((value) => (
					<button
						key={value}
						type="button"
						aria-pressed={kind === value}
						className={styles.kindChip}
						data-active={kind === value ? "" : undefined}
						data-agent-team-tool-kind={value}
						onClick={() => setKind(value)}
					>
						{t(toolKindKey(value))}
					</button>
				))}
			</div>
			<Input
				aria-label={t("fieldName")}
				data-agent-team-tool-name=""
				disabled={action.pending}
				onChange={(event) => setName(event.currentTarget.value)}
				placeholder={t("fieldName")}
				value={name}
			/>
			<Input
				aria-label={t("fieldDetail")}
				data-agent-team-tool-detail=""
				disabled={action.pending}
				onChange={(event) => setDetail(event.currentTarget.value)}
				placeholder={t("fieldDetail")}
				value={detail}
			/>
			<Button
				data-agent-team-tool-submit=""
				disabled={name.trim() === "" || !canSubmit}
				hierarchy="primary"
				onClick={submit}
				pending={action.pending}
			>
				{t("add")}
			</Button>
			<ErrorLine text={action.error} />
		</Stack>
	);
}

/** The sheet's form for one knowledge item: its kind, title and path or link. */
function AddKnowledgeForm({
	team,
	member,
	configHold,
	allowCreate,
	close,
}: {
	readonly team: WorkspaceId;
	readonly member: MemberView;
	readonly configHold: ConfigHold;
	/** The member has no configuration yet (the list answered): adding makes it. */
	readonly allowCreate: boolean;
	readonly close: () => void;
}) {
	const { t } = useMessages(messages);
	const makeIn = useMakeIn();
	const action = useAction();
	const [kind, setKind] = useState<KnowledgeKind>("file");
	const [title, setTitle] = useState("");
	const [target, setTarget] = useState("");
	const edit = configHold.kind === "ready" ? configHold.held.can.edit : undefined;
	const canSubmit = edit !== undefined || allowCreate;
	const submit = async () => {
		const trimmedTitle = title.trim();
		const trimmedTarget = target.trim();
		if (trimmedTitle === "" || trimmedTarget === "" || !canSubmit) return;
		const result =
			edit !== undefined
				? await action.run((ctx) => edit.addKnowledge({ kind, title: trimmedTitle, target: trimmedTarget }, ctx))
				: await action.run((ctx) =>
						makeIn(
							team,
							MemberConfigKind,
							{
								name: `${member.name} · 能力配置`,
								input: {
									member: member.id,
									session: member.session,
									toolbox: [],
									knowledge: [
										{
											id: uuidv7() as KnowledgeItem["id"],
											kind,
											title: trimmedTitle,
											target: trimmedTarget,
										},
									],
								},
							},
							ctx,
						),
					);
		if (result.kind === "done") close();
	};
	return (
		<Stack gap="small">
			<div className={styles.kindPicker}>
				{(["file", "link"] as const).map((value) => (
					<button
						key={value}
						type="button"
						aria-pressed={kind === value}
						className={styles.kindChip}
						data-active={kind === value ? "" : undefined}
						data-agent-team-knowledge-kind={value}
						onClick={() => setKind(value)}
					>
						{t(value === "file" ? "knowledgeKindFile" : "knowledgeKindLink")}
					</button>
				))}
			</div>
			<Input
				aria-label={t("fieldTitle")}
				data-agent-team-knowledge-title=""
				disabled={action.pending}
				onChange={(event) => setTitle(event.currentTarget.value)}
				placeholder={t("fieldTitle")}
				value={title}
			/>
			<Input
				aria-label={kind === "file" ? t("fieldPath") : t("fieldLink")}
				data-agent-team-knowledge-target=""
				disabled={action.pending}
				onChange={(event) => setTarget(event.currentTarget.value)}
				placeholder={kind === "file" ? t("fieldPath") : t("fieldLink")}
				value={target}
			/>
			<Button
				data-agent-team-knowledge-submit=""
				disabled={title.trim() === "" || target.trim() === "" || !canSubmit}
				hierarchy="primary"
				onClick={submit}
				pending={action.pending}
			>
				{t("add")}
			</Button>
			<ErrorLine text={action.error} />
		</Stack>
	);
}
