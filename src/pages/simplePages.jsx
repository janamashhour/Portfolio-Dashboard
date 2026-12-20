// src/pages/simplePages.jsx
// The small content sections. Each one just says WHICH table, WHICH fields and
// WHICH columns to show. All the saving / deleting logic is in CrudPage.jsx.
import CrudPage from '../components/CrudPage';
import { Pill } from '../components/ui';
import { formatDate } from '../lib/helpers';

// ---------------- Categories (table: categories) ----------------
const categoryOrder = [{ col: 'name' }];
export function Categories() {
  return (
    <CrudPage
      title="Categories" singular="Category" subtitle="Group your projects: 3D, Web Design, UI/UX, Game Design..."
      table="categories" idCol="category_id" select="*, projects(count)" orderBy={categoryOrder}
      searchKeys={['name', 'slug', 'description']}
      defaults={{ color_hex: '#D9404F' }}
      fields={[
        { name: 'name', label: 'Name', required: true, maxLength: 40, placeholder: 'Web Design' },
        { name: 'slug', label: 'Slug', required: true, hint: 'Web address part, lowercase with dashes.', maxLength: 40,
          validate: (v) => (/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v) ? '' : 'Use only lowercase letters, numbers and dashes.') },
        { name: 'color_hex', label: 'Colour', required: true, type: 'color' },
        { name: 'description', label: 'Description', type: 'textarea', maxLength: 200 },
      ]}
      columns={[
        { label: 'Category', render: (r) => (<span className="swatch-name"><i style={{ background: r.color_hex }} /><strong>{r.name}</strong></span>) },
        { label: 'Slug', render: (r) => <code>{r.slug}</code> },
        { label: 'Description', render: (r) => r.description || <span className="muted">-</span> },
        { label: 'Projects', render: (r) => r.projects?.[0]?.count ?? 0 },
      ]}
      canDelete={(r) => (r.projects?.[0]?.count > 0
        ? `"${r.name}" still has ${r.projects[0].count} project(s). Move or delete those projects first.` : '')}
    />
  );
}

// ---------------- Technologies (table: tools) ----------------
const toolOrder = [{ col: 'type' }, { col: 'name' }];
export function Technologies() {
  return (
    <CrudPage
      title="Technologies" singular="Technology" subtitle="Tools and languages you can attach to a project."
      table="tools" idCol="tool_id" select="*, project_tools(count)" orderBy={toolOrder}
      searchKeys={['name', 'type']}
      defaults={{ type: 'software' }}
      fields={[
        { name: 'name', label: 'Name', required: true, maxLength: 40, placeholder: 'Blender' },
        { name: 'type', label: 'Type', required: true, type: 'select', options: ['software', 'language', 'framework'] },
        { name: 'icon_url', label: 'Icon link', type: 'url', full: true, hint: 'Optional. A full https:// link to a small logo.' },
      ]}
      columns={[
        { label: 'Name', render: (r) => <strong>{r.name}</strong> },
        { label: 'Type', render: (r) => <Pill value={r.type} /> },
        { label: 'Used in', render: (r) => `${r.project_tools?.[0]?.count ?? 0} project(s)` },
      ]}
      canDelete={(r) => (r.project_tools?.[0]?.count > 0
        ? `"${r.name}" is used by ${r.project_tools[0].count} project(s). Remove it from those projects first.` : '')}
    />
  );
}

// ---------------- About-me sections (table: cv_entries) ----------------
// One table, four types: education, experience, skill, achievement.
const cvOrder = [{ col: 'sort_order' }, { col: 'start_date', asc: false }];

function CvSection({ type, title, singular, subtitle, titleLabel, orgLabel, withDates, titlePlaceholder, orgPlaceholder }) {
  const filter = { entry_type: type };
  const dateRange = (r) => {
    if (!r.start_date && !r.end_date) return <span className="muted">-</span>;
    const a = r.start_date ? formatDate(r.start_date) : '';
    const b = r.end_date ? formatDate(r.end_date) : 'Present';
    return `${a} to ${b}`;
  };
  const fields = [
    { name: 'title', label: titleLabel, required: true, maxLength: 80, placeholder: titlePlaceholder },
    { name: 'organization', label: orgLabel, maxLength: 80, placeholder: orgPlaceholder },
    ...(withDates ? [
      { name: 'start_date', label: 'Start date', type: 'date' },
      { name: 'end_date', label: 'End date', type: 'date', hint: 'Leave empty if it is still going.',
        validate: (v, all) => (all.start_date && v < all.start_date ? 'The end date cannot be before the start date.' : '') },
    ] : []),
    { name: 'description', label: 'Description', type: 'textarea', maxLength: 400 },
    { name: 'sort_order', label: 'Order', type: 'number', hint: 'Smaller numbers show first.' },
  ];
  const columns = [
    { label: titleLabel, render: (r) => <strong>{r.title}</strong> },
    { label: orgLabel, render: (r) => r.organization || <span className="muted">-</span> },
    ...(withDates ? [{ label: 'When', render: dateRange }] : []),
    { label: 'Order', render: (r) => r.sort_order },
  ];
  return (
    <CrudPage
      title={title} singular={singular} subtitle={subtitle}
      table="cv_entries" idCol="entry_id" orderBy={cvOrder} filter={filter}
      searchKeys={['title', 'organization', 'description']}
      defaults={{ entry_type: type, sort_order: 0, __fixed: { entry_type: type } }}
      activityType="cv_entry" fields={fields} columns={columns}
    />
  );
}

export const Education = () => (
  <CvSection type="education" title="Education" singular="Education entry" subtitle="Schools, universities and courses."
    titleLabel="Degree or course" orgLabel="School" withDates titlePlaceholder="Digital Design" orgPlaceholder="Egypt University of Informatics" />
);
export const Experience = () => (
  <CvSection type="experience" title="Experience" singular="Experience entry" subtitle="Jobs, internships and freelance work."
    titleLabel="Role" orgLabel="Company" withDates titlePlaceholder="UI/UX Intern" orgPlaceholder="Company name" />
);
export const Skills = () => (
  <CvSection type="skill" title="Skills" singular="Skill" subtitle="What you are good at."
    titleLabel="Skill" orgLabel="Tools used" withDates={false} titlePlaceholder="3D modeling" orgPlaceholder="Blender" />
);
export const Achievements = () => (
  <CvSection type="achievement" title="Achievements" singular="Achievement" subtitle="Awards, certificates and highlights."
    titleLabel="Achievement" orgLabel="Given by" withDates titlePlaceholder="Best Design Project" orgPlaceholder="University" />
);
