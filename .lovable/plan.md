

## Per-User Workspace Visibility for Staff

### Overview
Add the ability to assign specific workspaces to staff users, controlling which workspaces they see on the portal. Users with no assignments see all workspaces (backward-compatible default).

### Database Changes

**New table: `staff_workspace_access`**
- `id` UUID PK
- `profile_id` UUID NOT NULL (references profiles)
- `workspace_id` UUID NOT NULL (references workspaces)
- `created_at` TIMESTAMPTZ
- Unique constraint on `(profile_id, workspace_id)`
- RLS: authenticated users can read their own rows; super admins can manage all

**New helper function: `get_staff_visible_workspaces(uuid)`**
- SECURITY DEFINER function
- Returns UUID[] of workspace IDs the user can access
- If no rows exist in `staff_workspace_access` for the user, returns NULL (meaning "all workspaces")

### Portal Changes (`PortalPage.tsx`)
- After loading workspaces, fetch the current user's `staff_workspace_access` rows
- If assignments exist, filter the workspace list to only show assigned workspaces
- If no assignments exist, show all (current behavior preserved)
- Also filter quick actions to only show relevant workspace shortcuts

### Catalogue Page (`WorkspaceCataloguePage.tsx`)
- Check if user has access to the workspace before rendering
- Redirect to portal if they try to access a restricted workspace via URL

### Admin UI (`UserManagementTab.tsx`)
- Add a "Workspace Access" column or section to the user edit dialog
- Show checkboxes for each active workspace
- Empty selection = "All workspaces" (with a note explaining this)
- Save creates/deletes rows in `staff_workspace_access`

### Submit Request Page
- Filter workspace options by the user's allowed workspaces

### Technical Details
- Agents bypass this check entirely — they already have `workspace_agents` controlling their scope
- Super admins always see all workspaces
- The `staff_workspace_access` table is purely for portal/staff visibility, not for RLS on requests themselves (staff can still see their own requests from any workspace via My Requests)

### Files to Create/Edit
1. **Migration**: Create `staff_workspace_access` table + helper function
2. `src/pages/PortalPage.tsx` — filter workspaces by access
3. `src/pages/WorkspaceCataloguePage.tsx` — access check
4. `src/components/admin/UserManagementTab.tsx` — workspace access management in user edit
5. `src/pages/SubmitRequestPage.tsx` — filter workspace options if applicable

