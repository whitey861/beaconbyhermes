INSERT INTO workspace_agents (workspace_id, profile_id, workspace_role, is_active) VALUES
  ('314bdcaa-dd35-4f74-ba7a-27c75fdb1cf5', '249b135b-b2eb-4a37-acf3-518a89329bd3', 'workspace_admin', true),
  ('169164f9-9020-437b-ade7-f4cc91986a8c', '249b135b-b2eb-4a37-acf3-518a89329bd3', 'workspace_admin', true),
  ('dce3d500-247b-48e4-bcea-6517fd08a917', '249b135b-b2eb-4a37-acf3-518a89329bd3', 'workspace_admin', true),
  ('f05ec690-5aff-4850-9e71-185b158e44ae', '249b135b-b2eb-4a37-acf3-518a89329bd3', 'workspace_admin', true),
  ('4107664a-bcb6-4e30-a177-6e34a66298b0', '249b135b-b2eb-4a37-acf3-518a89329bd3', 'workspace_admin', true)
ON CONFLICT DO NOTHING;