# EFCC editor interface

## Component structure

The editor at `/editor` renders its own workspace. The app root supplies the theme provider shared with the public website. `EditorSession` creates one Zustand store from a validated catalog of supplied artwork and development fixtures. A fresh editor and **Reset card** start at the first supplied Epic template. Saved projects restore their original selections. The store provider covers the header, configuration panel, and preview workspace. [Supplied artwork](production-assets.md)

The site and editor share the Poppins interface, navy and blue theme tokens, controls, and theme menu. The editor’s theme applies to the workspace and its controls. [Shared design system](design-system.md)

Select **EFCC home** in the editor header to return to the homepage. The link waits for pending saves. If a save fails, the current draft stays in the editor and the save status shows the available recovery action. Select **Create Card** on the homepage to reenter the editor on the same website address. [Project persistence](project-persistence.md)

## Card Configuration

`CardConfiguration` reads the current selection and its compatible choices from the store. Card type, template, and frame each use native radio groups. The template gallery shows every current template for the selected type across internal series. A selected template resolves its internal series automatically. Template and frame tiles display artwork with a checkmark on the selected tile. Screen readers receive the template or frame name and any frame booster description.

Select a radio option by clicking or tapping its tile. When a radio button has focus, use the arrow keys to select the next or previous option. The selected tile shows a checkmark. Gallery columns adapt to the panel width.

`AssetThumbnail` uses local images and fits artwork proportionally inside consistent thumbnail slots. The selected template image loads eagerly. Other images load near the viewport. When available, the component tries the optional thumbnail first. When the thumbnail fails, it tries the background or frame asset. If that asset also fails, the tile shows “Preview unavailable” and remains selectable. Frame previews use a checkerboard to show transparency. Booster labels come from the catalog when available.

A saved project can display its archived template or its previously selected frame. The new frame choices come from the template?s compatibility list.

## Selection transitions

The store applies valid changes, keeps the current selection for no-ops, and reports rejected requests. When a change conflicts with the draft, `SelectionConflictDialog` shows the requested target and the required decisions. The store keeps the draft until the user confirms the transition.

1. For an image limit, select the specific layers to remove until the remaining count meets the target limit.
2. For an inapplicable date, select the checkbox to clear it.
3. For each affected font size, select the checkbox to use the template default or remove the custom size.
4. When all choices are complete, select **Apply changes**.

The dialog shows each custom font size and the target range if available. The confirmed change applies in one store update. The remaining image layers keep their order. Stored image assets stay available.

Select **Cancel** or press Escape to keep the current project. The dialog moves focus to its heading and returns focus to the selection control on dismissal. If another project edit invalidates the request, the dialog shows an expired-request message. Close it and request the selection again.

Big Time accepts a draft with no date. Card Configuration shows that a date is required before export.

## Responsive layout

| Width | Layout |
| --- | --- |
| Below 1024 px | Preview above a tabbed configuration panel. The page scrolls vertically. |
| 1024 px and above | A 336 px configuration sidebar sits beside the preview workspace. The settings and preview can scroll independently, and the tab bar stays above the settings. |

The configuration panel opens the Card tab by default. Both layouts offer Card, Player, Team, Images, and Text. Arrow keys select adjacent tabs. Home and End select the first and last tabs. The editor keeps the active tab when the layout changes.

## Player Information

The Player Information section edits the name, overall rating, and position. The name field counts Unicode code points and accepts up to 30. Input method composition stays in the field until it ends. A valid change updates the card immediately.

The rating field accepts a whole number from 90 to 112. The step buttons change the rating by one. From an empty rating, the increase button sets it to 90. Position uses the domain list and has an empty option.

The Big Time card shows a native date field. The store saves the date as `YYYY-MM-DD`. The card shows the date in English, for example `23 Jun '26`. The formatter uses calendar components, so the time zone has no effect.

Empty player fields are valid in a draft. Completed-card validation requires the player details and the Big Time date. An invalid entry stays in the field while it has focus. The card keeps the last valid value. When the field loses focus, it restores that value. A template change, project replacement, or card reset clears obsolete field input.

## Typography

The Typography section shows one control for each text field that the selected template uses. The template supplies the minimum, maximum, and default size. The range control steps by one logical pixel for integer ranges and values. The numeric field also accepts fractional sizes within the template range.

The single reset button restores the default for that field. Reset all font sizes restores every size for the active template in one action. Template changes keep compatible custom sizes. If a size conflicts, the conflict dialog requires an explicit choice.

A focused exact field groups accepted values until blur, Enter, or unmount. An input method edit commits on composition end. A slider groups pointer movement and records keyboard steps individually. The store applies valid edits to the preview as they occur.

## Club and national team

Open **Browse teams** in the desktop Club / National Team section or the mobile Team tab. Pick **Club** or **National team** to see up to five suggested teams with local artwork. The standard build suggests available club fixtures. Search by name, alias, or association to see the five best matches from the entire active catalog. Clear the search to restore the suggestions. Two teams with the same name show their association below the name.

Use Up and Down in the search field to move through results. Press Enter to select the active result, or the first result if none is active. Escape closes the search and restores focus to the browse button. The summary shows the team on the card and announces selection changes. Search, browsing mode, and closing the search leave the selection intact. **Clear selection** removes it.

The team browser keeps each mode radio inside its visible label. Previously the desktop radio could be positioned against the document outside the sidebar. The browser scrolled the whole editor to focus it. Clicking a mode or using the radio arrow keys keeps the focus target and the preview in place. The results list resets for the new mode and still scrolls independently during keyboard navigation.

The preview fits one crest or flag inside the template team box and preserves its proportions. The team artwork follows the template layer order. If its image is unavailable, the preview shows an artwork status. The rest of the card remains visible. See the [team assets guide](team-assets.md) for fixture details and asset approval requirements.

## Player Images

Choose or drop still PNG, JPEG, or WebP files under **Player Images**. On mobile, open the **Images** tab. The panel shows the template capacity and reports rejected files individually. The layer list shows the frontmost image first.

Select a layer in the list or on the card. Drag the image to move it. Use the corner handles to scale the visible image. Use the rotation handle to rotate it. **Reset Transformation** preserves the image edits.

Open **Edit Player Image** from the layer list or the pencil button on the selection. The bottom toolbar stays available across tools. On desktop, the preview controls sit in the center. On mobile, the preview controls sit above the edit actions. **Apply** commits the draft as one change. **Cancel** discards the draft. **Reset All** clears the image edits in the draft. **Reset card** clears the current card from the main editor.

See the [image editor guide](image-editor.md) for tool behavior, image formats, and size limits.

## Preview and zoom

`PreviewWorkspace` measures its available space with `ResizeObserver`. The canvas loads through a browser-only dynamic import. The workspace shows a loading message or an asset error as applicable.

`CardCanvas` uses the template dimensions and draws elements in the template layer order. It draws the selected frame. The canvas draws the separate star asset for fixed-star templates and for the plain Highlight frame. Frames with embedded stars supply the entire star element. Player text uses the template layout, alignment, rotation, and font styles.

The preview draws the original text at its chosen size. The canvas clips text at defined template bounds and at the card edges. A warning above the card identifies overflow. The preview keeps the card dimensions stable and preserves the original text and size in the project.

Development fixtures use system fonts. Supplied templates use local `FontFace` sources and redraw the canvas text once the fonts load. The preview reports fonts that fail to load and characters that use system fallback. The PNG renderer waits for the configured faces. [Font assignments](production-assets.md#fonts-and-typography)

Zoom ranges from 25% to 200% of the responsive fit size in 25 percentage-point steps. When template dimensions change, the workspace recalculates the fit and retains the zoom percentage. Fit resets zoom to 100% of the current fit size. If the card fits, the workspace centers it. If the enlarged card exceeds the workspace bounds, the workspace scrolls.

The empty card message is an HTML overlay. An incomplete draft keeps blank player values. The placeholder does not become part of the canvas.

## Reset card

1. Select **Reset card** to open the modal dialog.
2. Select **Cancel** or press Escape to keep the current card.
3. Select **Reset card** to restore the blank catalog draft.

When the dialog opens, it focuses Cancel. After closing, focus returns to **Reset card**. One Undo restores the prior draft. One Redo reapplies the reset.

## Undo and Redo

The header enables Undo and Redo when an edit is available. Use Ctrl+Z or Cmd+Z for Undo and Ctrl+Shift+Z or Cmd+Shift+Z for Redo. In **Edit Player Image**, these shortcuts affect the draft. Ctrl+Y and Cmd+Y also redo a draft edit. Focused text fields keep their browser shortcuts. See [editor history](editor-history.md) for the session boundaries.

## Control availability

The save status beneath the header shows restoration, pending changes, saving, and completed local saves. Startup temporarily locks the controls while restoring. Storage and recovery errors offer **Retry Auto Save**. Replacing a conflicting or invalid saved card requires confirmation. See [project persistence](project-persistence.md).

| Control | Availability |
| --- | --- |
| Card type, template, frame | Supplied artwork and compatible frames. Archived templates appear when a saved card uses one. |
| Light, Dark, System | Select the theme menu in the header. System follows the device appearance. The selection persists across pages and browser sessions. |
| Zoom and Fit | Available in the preview |
| Reset card | Available with confirmation |
| Undo and Redo | Available in the header for retained edits |
| Export | Download a PNG from the header at 1×, 2×, or 3× template resolution |
| Player information and font sizes | Available in Player Information and Typography |
| Club or national team | Search and select imported national flags, fictional club fixtures, or real crests when the local evaluation pack is enabled. [Team asset catalog](team-assets.md) |
| Image editing | Upload and arrange PNG, JPEG, or WebP layers. Crop, mask, and remove backgrounds in the image editor. |
| Selection conflict resolution | Available for image limits, dates, and font sizes |

The Export dialog shows any missing card requirements and defaults to 2×. You can edit the filename before downloading. The dialog offers direct file sharing when the browser supports it. PNGs preserve the card artwork, player image edits, and transparency shown in the preview. [PNG export](card-export.md)
