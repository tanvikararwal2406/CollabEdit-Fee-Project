// Team members from the 1st evaluation + role-based permissions.
export const TEAM = [
  { id: 'tanvi', name: 'Tanvi', role: 'owner', color: '#7c3aed' },
  { id: 'prabhnoor', name: 'Prabhnoor', role: 'editor', color: '#2563eb' },
  { id: 'sejal', name: 'Sejaldeep', role: 'commenter', color: '#059669' },
  { id: 'vani', name: 'Vani', role: 'viewer', color: '#d97706' },
]

export const ROLES = ['owner', 'editor', 'commenter', 'viewer']

const PERMISSIONS = {
  edit: ['owner', 'editor'],
  comment: ['owner', 'editor', 'commenter'],
  resolve: ['owner', 'editor'],
  version: ['owner', 'editor'],
  restore: ['owner', 'editor'],
  decide: ['owner', 'editor'],
  task: ['owner', 'editor', 'commenter'],
  share: ['owner'],
}

export const can = (role, action) => (PERMISSIONS[action] || []).includes(role)

export const ROLE_LABEL = {
  owner: 'Owner',
  editor: 'Editor',
  commenter: 'Commenter',
  viewer: 'Viewer',
}

export const userById = (id) => TEAM.find((u) => u.id === id)
