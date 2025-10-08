<concept_spec>
concept SubtaskBreakdown[Task]

purpose
    allows a large, complex task to be decomposed into smaller
    subtasks, with LLM assistance if automatic;
    keeps track of parent-child task relations

principle
    a user either requests to automatically generate subtasks
    for a task (which calls an LLM), or adds subtasks manually

state
    a Decomposed set of Tasks with
        an optional parent Task
        a children seq of Tasks
        a completedChildren Number

    invariants
        every subtask's due date does not exceed the parent task's due date
        any task that has at least one child task must be in the Decomposed set

actions    
    async autoBreakdown(llm: GeminiLLM, task: Task): (children: set of Tasks)
        requires task does not exist in the Decomposed set,
                 or it exists but task.children is empty and task.status = TODO or IN_PROGRESS
        effects if task is not in Decomposed, add it to Decomposed with unassigned parent.
                uses llm to automatically generate a sequence of subtasks (Tasks, created
                    with the Task concept) based on the given task's title, description
                    and other attributes.
                set task.children to this sequence, then return this sequence
    
    addSubtask(task: Task, child: Task): (void)
        requires either task does not exist in the Decomposed set, or
                 (task exists in the Decomposed set and child does not exist in task.children).
                 child's due date is not after parent task's due date.
        effects append child at the end of task.children
    
    reorderSubtasks(task: Task, newChildren: seq of Tasks): (void)
        requires task exists in the Decomposed set
                 and newChildren is a permutation of task.children
        effects set task.children = newChildren
    
    incrementCompletedChildren(task: Task): (void)
        requires task exists in the Decomposed set with status = TODO or IN_PROGRESS,
                 task.completedChildren < length of task.children
        effects increase task.completedChildren by 1
    
    decrementCompletedChildren(task: Task): (void)
        requires task exists in the Decomposed set with status = IN_PROGRESS,
                 task.completedChildren > 0
        effects decrease task.completedChildren by 1
    
    isTaskLeaf(task: Task): (leaf: Boolean)
        effects return true if (task exists in the Decomposed set and task.children is empty),
                    or if task does not exist in Decomposed; return false otherwise

notes
    addSubtask does not check for duplicate titles as this may be a user choice
    the converse of the second invariant is not necessarily true; that is, there may be a task in Decomposed that has no child tasks, e.g. its child task was deleted separately
</concept_spec>