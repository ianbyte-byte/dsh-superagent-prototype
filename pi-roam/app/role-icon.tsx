// A member's icon tile: the assistant's robot, a role icon for the default roster's roles and a person for anyone
// added later; and the tone its tile is tinted with.

import {
	CodeIcon,
	DrawIcon,
	EditSquareIcon,
	LayersIcon,
	PersonIcon,
	SmartToyIcon,
	TaskAltIcon,
} from "@earendil-works/pi-roam/v1/web";

/** The icon of a member: its role's, the assistant's robot, or a person for a member added later. */
export function RoleIcon({ member }: { readonly member: { readonly name: string; readonly assistant: boolean } }) {
	if (member.assistant) return <SmartToyIcon />;
	switch (member.name) {
		case "架构师":
			return <LayersIcon />;
		case "开发工程师":
			return <CodeIcon />;
		case "产品设计师":
			return <EditSquareIcon />;
		case "UI/UX 设计师":
			return <DrawIcon />;
		case "测试工程师":
			return <TaskAltIcon />;
		default:
			return <PersonIcon />;
	}
}

/** The tone a member's icon tile is tinted with. */
export function roleTone(member: { readonly name: string; readonly assistant: boolean }): string {
	if (member.assistant) return "information";
	switch (member.name) {
		case "架构师":
			return "warning";
		case "开发工程师":
			return "information";
		case "产品设计师":
			return "positive";
		case "UI/UX 设计师":
			return "negative";
		case "测试工程师":
			return "positive";
		default:
			return "neutral";
	}
}
