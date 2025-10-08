# Concept Spec
## Original
**concept** SubtaskBreakdown[Task]\
**purpose** allows a large, complex task to be decomposed into smaller subtasks; keeps track of parent-child task relations\
**principle** a user either requests to automatically generate subtasks for a task, or adds subtasks manually. Subtasks initially inherit attributes from their parent task but these can be changed as long as the due date does not go beyond the parent task due date\
**state**\
&nbsp;&nbsp;a Decomposed set of Tasks with\
&nbsp;&nbsp;&nbsp;&nbsp;an optional parent Task\
&nbsp;&nbsp;&nbsp;&nbsp;a children seq of Tasks\
&nbsp;&nbsp;&nbsp;&nbsp;a completedChildren Number\
**actions**\
&nbsp;&nbsp;autoBreakdown(task: Task): (children: set of Tasks)\
&nbsp;&nbsp;&nbsp;&nbsp;**requires** task does not exist in the Decomposed set, or it exists but task.children is empty\
&nbsp;&nbsp;&nbsp;&nbsp;**effects** if task is not in Decomposed, add it to Decomposed with unassigned parent. Automatically generate a sequence of subtasks (Tasks, created with the Task concept above) based on the given task's title, description and other attributes. set task.children to this sequence, then return this sequence\
&nbsp;&nbsp;addSubtask(task: Task, child: Task): (void)\
&nbsp;&nbsp;&nbsp;&nbsp;**requires** task exists in the Decomposed set and child does not exist in task.children\
&nbsp;&nbsp;&nbsp;&nbsp;**effects** append child at the end of task.children\
&nbsp;&nbsp;reorderSubtasks(task: Task, newChildren: seq of Tasks): (void)\
&nbsp;&nbsp;&nbsp;&nbsp;**requires** task exists in the Decomposed set and newChildren is a permutation of task.children\
&nbsp;&nbsp;&nbsp;&nbsp;**effects** set task.children = newChildren\
&nbsp;&nbsp;incrementCompletedChildren(task: Task): (void)\
&nbsp;&nbsp;&nbsp;&nbsp;**requires** task exists in the Decomposed set with status = TODO or IN_PROGRESS, task.completedChildren < length of task.children\
&nbsp;&nbsp;&nbsp;&nbsp;**effects** increase task.completedChildren by 1\
&nbsp;&nbsp;decrementCompletedChildren(task: Task): (void)\
&nbsp;&nbsp;&nbsp;&nbsp;**requires** task exists in the Decomposed set with status = IN_PROGRESS or DONE, task.completedChildren > 0\
&nbsp;&nbsp;&nbsp;&nbsp;**effects** decrease task.completedChildren by 1\
&nbsp;&nbsp;isTaskLeaf(task: Task): (leaf: Boolean)\
&nbsp;&nbsp;&nbsp;&nbsp;**effects** return true if (task exists in the Decomposed set and task.children is empty), or if task does not exist in Decomposed; return false otherwise

## AI-Augmented
**concept** SubtaskBreakdown[Task]\
**purpose** allows a large, complex task to be decomposed into smaller subtasks, with LLM assistance if automatic; keeps track of parent-child task relations\
**principle** a user either requests to automatically generate subtasks for a task (which calls an LLM), or adds subtasks manually\
**state**\
&nbsp;&nbsp;a Decomposed set of Tasks with\
&nbsp;&nbsp;&nbsp;&nbsp;an optional parent Task\
&nbsp;&nbsp;&nbsp;&nbsp;a children seq of Tasks\
&nbsp;&nbsp;&nbsp;&nbsp;a completedChildren Number\
&nbsp;&nbsp;invariants\
&nbsp;&nbsp;&nbsp;&nbsp;every subtask's due date does not exceed the parent task's due date\
**actions**\
&nbsp;&nbsp;async autoBreakdown(llm: GeminiLLM, task: Task): (children: set of Tasks)\
&nbsp;&nbsp;&nbsp;&nbsp;**requires** task does not exist in the Decomposed set, or it exists but task.children is empty and task.status = TODO or IN_PROGRESS\
&nbsp;&nbsp;&nbsp;&nbsp;**effects** if task is not in Decomposed, add it to Decomposed with unassigned parent. Uses llm to automatically generate a sequence of subtasks (Tasks, created with the Task concept) based on the given task's title, description and other attributes. set task.children to this sequence, then return this sequence\
&nbsp;&nbsp;addSubtask(task: Task, child: Task): (void)\
&nbsp;&nbsp;&nbsp;&nbsp;**requires** either task does not exist in the Decomposed set, or\
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;(task exists in the Decomposed set and child does not exist in task.children).\
&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;child's due date is not after parent task's due date.\
&nbsp;&nbsp;&nbsp;&nbsp;**effects** if task does not exist in the Decomposed set, add it; append child at the end of task.children\
&nbsp;&nbsp;reorderSubtasks(task: Task, newChildren: seq of Tasks): (void)\
&nbsp;&nbsp;&nbsp;&nbsp;**requires** task exists in the Decomposed set and newChildren is a permutation of task.children\
&nbsp;&nbsp;&nbsp;&nbsp;**effects** set task.children = newChildren\
&nbsp;&nbsp;incrementCompletedChildren(task: Task): (void)\
&nbsp;&nbsp;&nbsp;&nbsp;**requires** task exists in the Decomposed set with status = TODO or IN_PROGRESS, task.completedChildren < length of task.children\
&nbsp;&nbsp;&nbsp;&nbsp;**effects** increase task.completedChildren by 1\
&nbsp;&nbsp;decrementCompletedChildren(task: Task): (void)\
&nbsp;&nbsp;&nbsp;&nbsp;**requires** task exists in the Decomposed set with status = IN_PROGRESS, task.completedChildren > 0\
&nbsp;&nbsp;&nbsp;&nbsp;**effects** decrease task.completedChildren by 1\
&nbsp;&nbsp;isTaskLeaf(task: Task): (leaf: Boolean)\
&nbsp;&nbsp;&nbsp;&nbsp;**effects** return true if (task exists in the Decomposed set and task.children is empty), or if task does not exist in Decomposed; return false otherwise

# User Interaction
## Sketches
![](ui_sketch.png)

Note that the UI handles existing subtasks a little differently than the backend. The backend throws an error if there are existing subtasks. If the user agrees to delete the existing subtasks even after the alert is shown, the existing subtasks will first be deleted before the backend is called again.

## User Journey
The user has just added a difficult and important task "Write final research paper for History class", due in 1 week's time. Instead of staring at a blank subtask list or wracking their brain on where to start, they tap the “Auto-breakdown with AI” button. NexTask sends the task details (title, description, due date, difficulty) to the LLM, which suggests subtasks like "Choose research topic", "Find three sources", "Draft outline", "Write introduction", "Write body paragraphs", "Proofread and finalize", with due dates spread out across the week. The system checks that there are no invalid fields, no subtask deadline exceeds the parent task's due date and that all titles are non-empty. The subtasks then appear on screen under the original task as proposed subtasks.

The user reviews the list, clicks one subtask to edit and save it ("Find five sources" instead of three) and clicks another subtask to delete it ("Choose research topic", since they have already decided on their topic). They then click the "Save" icon on the top right of the task edit page, to save the parent task. They can then immediately get to work on finding sources for their research paper if they wish, or whatever other task has been scheduled.

# Implementation
Note: my implementation for this assignment follows the concept spec to the best of my ability while keeping in mind the abstraction between the concepts I originally planned (that is, many actions related to parent-child task relations were declared in this concept). However, I think it may make more sense for some of these methods (e.g. increment/decrement children) to be included as part of the Task class instead in the full project, as they are directly modifying attributes of individual Tasks.

## Tests
### Test 1
The first test explored the scenario where the user manually adds subtasks before invoking the LLM. The goal was to confirm that the system correctly prevents AI-based breakdown on tasks that already have children, preserving the “requires” condition from the spec. The system behaved as expected: the manual addition succeeded, and the LLM attempt correctly failed with an error.

A possible prompt variant would be to include information about existing subtasks and their statuses, thus allowing additional subtasks to be generated rather than having to delete the existing subtasks or fail to generate new subtasks.

### Test 2
The LLM was given full control over the task breakdown in this test. It generated a list of 5 sensible subtasks with useful descriptions as well as due dates in chronological order.

A prompt variant added from this experiment was the following, to provide more specific and outcome-based subtasks, rather than generic ones like "Review and Refine Presentation: Check for clarity, accuracy, consistency, and overall flow. Make any necessary edits.":

```
Each subtask must represent a concrete deliverable with measurable output (e.g., "Design intro slide layout" instead of "Work on slides").
Avoid vague verbs like “do,” “work,” or “start.” Prefer nouns or results-oriented phrasing that indicate tangible progress.
```

### Test 3
This test combined manual and AI-assisted decomposition to simulate realistic workflow continuation. After generating an initial set using the LLM, some subtasks were defined by the user and the list of tasks was reordered. The system successfully handled the list of both AI-generated and manual subtasks.

A prompt variant added from this experiment was the condition to `Have due dates on or after today's date (${new Date().toDateString()})`, which I previously did not consider.

However, even with the conditions in the current prompt, it seems that the validation for the due date relationship between parent and child still fails sometimes. Perhaps instead of failing silently, I could consider making my validator automatically set any late child due dates to be the same as the parent's due date.

Moreover, there are still some similar subtasks generated even if they are not caught by the validator, e.g. "Review and Revise Paper Content" and "Edit and Proofread Final Paper". Future versions could incorporate semantic similarity checks or embeddings to filter near-duplicates beyond textual normalization.

# Plausible Issues
1. Empty/invalid fields

The LLM might return incomplete objects, e.g. subtasks missing titles or poorly formatted due dates. The validator checks all the subtasks to ensure they have at least a title and a valid due date set (descriptions are optional and other fields can be individually auto-filled if the user wants to).

2. Inconsistent due dates

The LLM might assign subtasks with due dates later than the parent task's due date. The validator checks every subtask's `dueDate` against the parent task's `dueDate`, throwing an error if there are inconsistent subtasks.

3. Duplicate/similar subtasks

The LLM might repeat subtask titles or duplicate them with minor variations. The validator checks all subtask titles and checks for (case-/whitespace-/punctuation-insensitive) duplicates, throwing an error if there are duplicate titles.