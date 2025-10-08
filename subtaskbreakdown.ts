/**
 * SubtaskBreakdown Concept - AI Augmented Version (with Validators)
 */

import { GeminiLLM } from './gemini-llm';

export enum Status {
    TODO = 'TODO',
    IN_PROGRESS = 'IN_PROGRESS',
    DONE = 'DONE'
}

export interface Task {
    id: string; // UUID
    title: string;
    description: string;
    dueDate: Date;
    duration: number;
    priority: number;
    difficulty: number;
    status: Status;
    owner: string; // User
    children: Task[];
    completedChildren: number;
}

export type ValidatorFn = (parent: Task, children: Task[]) => string | null;

export class SubtaskBreakdown {
    private decomposedTasks: Task[] = [];
    private validators: ValidatorFn[] = [];

    constructor() {
        this.addDefaultValidators();
    }

    /**
     * Automatically break down a task into subtasks using LLM
     * @param llm LLM object to be called
     * @param task parent task to be broken down into subtasks
     * @returns promise of a copy of the list of generated subtasks for this task
     * @throws error if task already has subtasks, is completed, LLM call fails or validation fails
     */
    async autoBreakdown(llm: GeminiLLM, task: Task): Promise<Task[]> {
        const existing = this.decomposedTasks.find(t => t.id === task.id);
        if (existing && existing.children.length > 0) {
            throw new Error(`Task "${task.title}" already has subtasks.`);
        }
        if (task.status === Status.DONE) {
            throw new Error(`Cannot decompose a completed task ("${task.title}").`);
        }

        let children: Task[] = [];

        try {
            console.log(`🤖 Requesting task decomposition from Gemini AI for task "${task.title}"...`);
            const prompt = this.createBreakdownPrompt(task);
            const text = await llm.executeLLM(prompt);

            console.log('✅ Received response from Gemini AI!');
            console.log('\n🤖 RAW GEMINI RESPONSE');
            console.log('======================');
            console.log(text);
            console.log('======================\n');
            
            children = this.parseLLMResponse(task, text);
        } catch (error) {
            console.error('❌ Error calling Gemini API:', (error as Error).message);
            throw error;
        }

        // Run validators
        const errors = this.validateSubtasks(task, children);
        if (errors.length > 0) {
            console.error('❌ Validation failed for AI-generated subtasks:');
            for (const e of errors) console.error(`- ${e}`);
            throw new Error('LLM-generated subtasks failed validation.');
        }

        task.children = children;
        task.completedChildren = 0;
        if (!existing) this.decomposedTasks.push(task);

        console.log(`✅ Added ${children.length} validated subtasks for "${task.title}".`);
        return [...children];
    }

    /**
     * Manually add a subtask
     * @param task parent task to add subtask to
     * @param child subtask to be added
     * @throws error if parent task does not exist, child already exists, child's due date is after parent's due date, or validation fails
     */
    addSubtask(task: Task, child: Task): void {
        if (child.dueDate > task.dueDate) {
            throw new Error(`Subtask "${child.title}" has due date after parent task's due date.`);
        }
        // to check the two conditions in the requires clause
        // (either task does not exist in the Decomposed set, or
        //         (task exists in the Decomposed set and child does not exist in task.children)),
        // we just need to check if the child exists in task.children.
        if (task.children.find(c => c.id === child.id)) {
            throw new Error(`Subtask "${child.title}" (id ${child.id}) already exists under parent task "${task.title}".`);
        }

        const existing = this.decomposedTasks.find(t => t.id === task.id);
        if (!existing) {
            // If task does not exist in decomposedTasks, add it
            task.children.push(child);
            this.decomposedTasks.push(task);
        } else {
            // Otherwise, just append the child
            existing.children.push(child);
        }
    }

    /**
     * Reorder existing subtasks
     * @param task parent task whose subtasks are to be reordered
     * @param newChildren new ordering of subtasks (must be a permutation of existing subtasks)
     * @throws error if parent task does not exist in Decomposed or newChildren is not a permutation of existing subtasks
     */
    reorderSubtasks(task: Task, newChildren: Task[]): void {
        const existing = this.ensureTaskInDecomposed(task);
        const oldChildren = existing.children;
        const sameTitles =
            oldChildren.map(c => c.id).sort().join(',') === newChildren.map(c => c.id).sort().join(',');
        if (!sameTitles) {
            throw new Error('New subtask list must be a permutation of existing subtasks.');
        }
        existing.children = newChildren;
    }

    /**
     * Increment completedChildren
     * @param task parent task whose completedChildren is to be incremented
     * @throws error if parent task does not exist in Decomposed, is already completed, or all children are already completed
     */
    incrementCompletedChildren(task: Task): void {
        const existing = this.ensureTaskInDecomposed(task);
        if (task.status === 'DONE') return;
        if (existing.completedChildren >= existing.children.length) {
            throw new Error('All children already completed.');
        }
        existing.completedChildren++;
    }

    /**
     * Decrement completedChildren
     * @param task parent task whose completedChildren is to be decremented
     * @throws error if parent task does not exist in Decomposed or has no completed children
     */
    decrementCompletedChildren(task: Task): void {
        const existing = this.ensureTaskInDecomposed(task);
        if (existing.completedChildren <= 0) {
            throw new Error('No completed children to decrement.');
        }
        existing.completedChildren--;
    }

    /**
     * Check if a task is a leaf (has no children)
     * @param task task to be checked
     * @returns true if task does not exist in Decomposed or has no children, false otherwise
     */
    isTaskLeaf(task: Task): boolean {
        const existing = this.decomposedTasks.find(t => t.id === task.id);
        if (!existing) return true;
        return existing.children.length === 0;
    }

    private ensureTaskInDecomposed(task: Task): Task {
        const found = this.decomposedTasks.find(t => t.id === task.id);
        if (!found) throw new Error(`Task "${task.title} (id ${task.id})" does not exist in Decomposed set.`);
        return found;
    }

    /**
     * LLM Prompt Construction
     * @param task parent task to be broken down
     * @returns prompt string
     */
    private createBreakdownPrompt(task: Task): string {
        return `
You are an intelligent task decomposition assistant.

Given a task with the following details:
- Title: ${task.title}
- Description: ${task.description}
- Due date: ${task.dueDate.toDateString()}
- Estimated duration: ${task.duration} minutes
- Difficulty: ${task.difficulty} (on a scale of 1 to 5, 5 being the hardest)
- Priority: ${task.priority} (on a scale of 1 to 5, 1 being the highest priority)

Break it down into an ordered list of 3-7 concrete subtasks that:
1. Must have at least a title and a valid due date. It is ok to omit other fields if you are unsure.
2. Have due dates on or before the parent task’s due date.
3. Have due dates on or after today's date (${new Date().toDateString()}).
4. Have correctly formatted due dates (MMM DD YYYY hh:mm).
5. Together complete the parent task logically.
6. Are actionable, measurable, and time-bounded.
7. Avoid duplicates or irrelevant steps.

Every subtask must include:
- a non-empty "title"
- a valid "dueDate" formatted as "MMM DD YYYY hh:mm"
Do not omit these fields under any circumstances.
If you are unsure about any task details, do your best to make reasonable assumptions to fill in gaps.

Each subtask must represent a concrete deliverable with measurable output (e.g., "Design intro slide layout" instead of "Work on slides").  
Avoid vague verbs like “do,” “work,” or “start.” Prefer nouns or results-oriented phrasing that indicate tangible progress.

Return your response as ONLY a JSON array of objects:
[
  { "title": "subtask title", "dueDate": "MMM DD YYYY hh:mm", "description": "short summary", "duration": number_of_minutes, "difficulty": difficulty_rating, "priority": priority_rating }
]

Do not include any text, such as code block formatting, outside the JSON array.
`;
    }

    /**
     * Parse Gemini response into Task objects
     * @param parent parent task
     * @param responseText raw text response from Gemini
     * @returns list of parsed subtasks
     * @throws error if response does not contain valid JSON array or if parsing fails
     */
    private parseLLMResponse(parent: Task, responseText: string): Task[] {
        const jsonMatch = responseText.match(/\[.*\]/s);
        if (!jsonMatch) throw new Error('No valid JSON array found in LLM response.');

        const parsed = JSON.parse(jsonMatch[0]);
        if (!Array.isArray(parsed)) throw new Error('Expected JSON array of subtasks.');

        const children: Task[] = [];

        for (const entry of parsed) {
            const title = entry.title ?? "";
            const description = entry.description ?? "";
            const dueDateStr = entry.dueDate ?? "";
            const duration = (typeof entry.duration === 'number' && entry.duration > 0) ? entry.duration : 1;
            const priority = (typeof entry.priority === 'number' && entry.priority >= 1 && entry.priority <= 5) ? entry.priority : parent.priority;
            const difficulty = (typeof entry.difficulty === 'number' && entry.difficulty >= 1 && entry.difficulty <= 5) ? entry.difficulty : Math.max(1, parent.difficulty - 1);

            // Check if dueDateStr is a reasonable date format (e.g., can be parsed to a valid Date)
            let dueDate: Date;
            if (typeof dueDateStr === 'string' && !isNaN(Date.parse(dueDateStr))) {
                dueDate = new Date(dueDateStr);
            } else {
                dueDate = new Date(parent.dueDate);
            }

            children.push({
                id: crypto.randomUUID(),
                title,
                description,
                dueDate,
                duration,
                priority,
                difficulty,
                status: Status.TODO,
                owner: parent.owner,
                children: [],
                completedChildren: 0
            } as Task);
        }

        return children;
    }

    public validateSubtasks(parent: Task, children: Task[]): string[] {
        const issues: string[] = [];
        for (const validator of this.validators) {
            const result = validator(parent, children);
            if (result) issues.push(result);
        }
        return issues;
    }

    private addValidator(validator: ValidatorFn): void {
        this.validators.push(validator);
    }

    private addDefaultValidators(): void {
        // Empty fields validator
        this.addValidator((_, children) => {
            const invalid = children.filter(
                c =>
                    typeof c.title !== 'string' ||
                    c.title.trim() === '' ||
                    !(c.dueDate instanceof Date) ||
                    isNaN(c.dueDate.getTime())
            );

            if (invalid.length > 0) {
                const titles = invalid.map(c => c.title || '(missing title)').join(', ');
                return `Some subtasks are missing required fields (title and/or valid due date): ${titles}`;
            }

            return null;
        });

        // Due date validator
        this.addValidator((parent, children) => {
            const invalid = children.filter(c => c.dueDate > parent.dueDate);
            return invalid.length > 0
                ? `Some subtasks (${invalid.map(c => c.title).join(', ')}) have due dates beyond parent task's due date (${parent.dueDate.toDateString()}).`
                : null;
        });

        // Duplicate titles validator
        this.addValidator((_, children) => {
            // Normalize: lowercase, remove punctuation, collapse whitespace
            const normalize = (s: string) =>
                s
                    .toLowerCase()
                    .replace(/[^\p{L}\p{N}]+/gu, ' ') // keep letters/numbers, replace punctuation with space
                    .replace(/\s+/g, ' ')             // collapse multiple spaces
                    .trim();

            const normalizedTitles = children.map(c => normalize(c.title));
            const duplicates = normalizedTitles.filter(
                (t, i) => normalizedTitles.indexOf(t) !== i
            );

            if (duplicates.length > 0) {
                const uniqueDuplicates = Array.from(new Set(duplicates));
                return `Duplicate subtask titles detected (ignoring punctuation and spacing): ${uniqueDuplicates.join(', ')}`;
            }

            return null;
        });
    }
}
