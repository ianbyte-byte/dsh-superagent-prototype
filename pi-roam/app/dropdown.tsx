// A small dropdown menu of the Agent Team app's toolbars (the work detail filter and its sort): a button that
// opens a list over a transparent backdrop, the picked item's value sent to the caller.

import { KeyboardArrowDownIcon } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import styles from "./agent-team.module.css";

/** One choice of a dropdown. */
export type DropdownOption = { readonly value: string; readonly label: string };

/** A dropdown button showing `label`, opening `options`; a pick calls `onPick` with the value. */
export function Dropdown({
	label,
	options,
	onPick,
	data,
	closeLabel,
}: {
	readonly label: string;
	readonly options: readonly DropdownOption[];
	readonly onPick: (value: string) => void;
	readonly data?: string | undefined;
	readonly closeLabel: string;
}) {
	const [open, setOpen] = useState(false);
	return (
		<div className={styles.dropdown}>
			<button
				type="button"
				className={styles.dropdownButton}
				aria-expanded={open}
				data-agent-team-dropdown={data}
				onClick={() => setOpen((value) => !value)}
			>
				<span>{label}</span>
				<KeyboardArrowDownIcon />
			</button>
			{open && (
				<>
					<button
						type="button"
						className={styles.menuBackdrop}
						aria-label={closeLabel}
						onClick={() => setOpen(false)}
					/>
					<div className={styles.menu} role="menu">
						{options.map((option) => (
							<button
								key={option.value}
								type="button"
								role="menuitem"
								className={styles.menuItem}
								onClick={() => {
									setOpen(false);
									onPick(option.value);
								}}
							>
								{option.label}
							</button>
						))}
					</div>
				</>
			)}
		</div>
	);
}
