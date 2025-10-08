/**
 * SubtaskBreakdown Test Cases
 * 
 * Demonstrates both manual and LLM-assisted decomposition
 */

import { Status, SubtaskBreakdown, Task } from './subtaskbreakdown';
import { GeminiLLM, Config } from './gemini-llm';
import assert from 'assert';

/**
 * Load configuration from config.json
 */
function loadConfig(): Config {
    try {
        const config = require('../config.json');
        return config;
    } catch (error) {
        console.error('❌ Error loading config.json. Please ensure it exists with your API key.');
        console.error('Error details:', (error as Error).message);
        process.exit(1);
    }
}

/**
 * Utility: create a base parent task
 */
function makeBaseTask(title = 'Write Research Paper'): Task {
    return {
        id: crypto.randomUUID(),
        title,
        description: 'A full 10-page research paper on renewable energy.',
        dueDate: new Date('2025-10-20T23:59'),
        duration: 600,
        priority: 2,
        difficulty: 4,
        status: Status.TODO,
        owner: 'Jamie',
        children: [],
        completedChildren: 0
    };
}

/* -------------------------------------------------------------------------- */
/* TEST CASE 1: Manual Decomposition                                          */
/* -------------------------------------------------------------------------- */

export async function testManualDecomposition(): Promise<void> {
    console.log('\n🧪 TEST CASE 1: Manual Decomposition');
    console.log('====================================');

    const breakdown = new SubtaskBreakdown();
    const task = makeBaseTask();

    console.log('📝 Adding subtasks manually...');
    const child1: Task = {
        id: crypto.randomUUID(),
        title: 'Conduct literature review',
        description: 'Read and summarize key research papers.',
        dueDate: new Date('2025-10-15T17:00'),
        duration: 180,
        priority: 2,
        difficulty: 3,
        status: Status.TODO,
        owner: 'Jamie',
        children: [],
        completedChildren: 0
    };

    const child2: Task = {
        id: crypto.randomUUID(),
        title: 'Write first draft',
        description: 'Draft the body sections of the paper.',
        dueDate: new Date('2025-10-18T17:00'),
        duration: 240,
        priority: 2,
        difficulty: 3,
        status: Status.TODO,
        owner: 'Jamie',
        children: [],
        completedChildren: 0
    };

    breakdown.addSubtask(task, child1);
    breakdown.addSubtask(task, child2);
    assert(task.children.length === 2, 'Task should have 2 children after manual addition');

    console.log('✅ Subtasks added manually:');
    task.children.forEach(c => console.log(` - ${c.title} (Due: ${c.dueDate.toDateString()})`));

    console.log('\n📋 Marking progress...');
    child1.status = Status.DONE;
    breakdown.incrementCompletedChildren(task);
    console.log(`Progress: ${task.completedChildren}/${task.children.length} subtasks complete`);
    assert(task.completedChildren === 1, 'Completed children count should be 1 after incrementing');

    console.log('\n📋 Reverting progress...');
    child1.status = Status.IN_PROGRESS;
    breakdown.decrementCompletedChildren(task);
    console.log(`Progress: ${task.completedChildren}/${task.children.length} subtasks complete`);

    console.log('\n🤖 Asking LLM to auto-generate subtasks should fail now...');
    const config = loadConfig();
    const llm = new GeminiLLM(config);
    try {
        const autoChildren = await breakdown.autoBreakdown(llm, task);
        assert(false, 'Should not reach this statement since error should have been caught, because task already has children');
    } catch (error) {
        console.log("✅ Caught expected error:", (error as Error).message);
    }
}

/* -------------------------------------------------------------------------- */
/* TEST CASE 2: LLM-Assisted Decomposition                                    */
/* -------------------------------------------------------------------------- */

export async function testLLMDecomposition(): Promise<void> {
    console.log('\n🧪 TEST CASE 2: LLM-Assisted Decomposition');
    console.log('==========================================');

    const breakdown = new SubtaskBreakdown();
    const config = loadConfig();
    const llm = new GeminiLLM(config);

    const task = makeBaseTask('Prepare Presentation Slides');
    console.log(`🎯 Decomposing task "${task.title}" using Gemini AI...`);

    await breakdown.autoBreakdown(llm, task);

    assert(task.children.length > 0, 'Task should have children after LLM decomposition');
    console.log('\n✅ LLM-generated subtasks:');
    task.children.forEach(c =>
        console.log(` - ${c.title} (Due: ${c.dueDate.toDateString()})`)
    );

    const child1 = task.children[0];
    console.log('\n📋 Marking progress...');
    child1.status = Status.DONE;
    breakdown.incrementCompletedChildren(task);
    console.log(`Progress: ${task.completedChildren}/${task.children.length} subtasks complete`);
    assert(task.completedChildren === 1, 'Completed children count should be 1 after incrementing');

    console.log('\n📋 Reverting progress...');
    child1.status = Status.IN_PROGRESS;
    breakdown.decrementCompletedChildren(task);
    console.log(`Progress: ${task.completedChildren}/${task.children.length} subtasks complete`);
}

/**
 * Prompt variant motivation:
 * In some cases, Gemini produced vague subtasks ("Work on slides", "Finish presentation").
 * To improve specificity, we added:
 * 
 * "Each subtask should describe a concrete deliverable (e.g., 'Design intro slide layout' instead of 'Start slides')."
 */


/* -------------------------------------------------------------------------- */
/* TEST CASE 3: Mixed Decomposition (Manual + LLM)                            */
/* -------------------------------------------------------------------------- */

export async function testMixedDecomposition(): Promise<void> {
    console.log('\n🧪 TEST CASE 3: Mixed Decomposition');
    console.log('===================================');

    const breakdown = new SubtaskBreakdown();
    const config = loadConfig();
    const llm = new GeminiLLM(config);

    const task = makeBaseTask('Plan Capstone Project');

    console.log('\n🤖 Asking LLM to auto-generate a few subtasks...');
    const autoChildren = await breakdown.autoBreakdown(llm, task);
    console.log('✅ AI added subtasks:');
    autoChildren.forEach(c => console.log(` - ${c.title}`));

    console.log('📝 Adding an additional manual subtask...');
    const child1: Task = {
        id: crypto.randomUUID(),
        title: 'Meet with advisor',
        description: 'Discuss capstone topic and proposal outline.',
        dueDate: new Date('2025-10-12T12:00'),
        duration: 60,
        priority: 1,
        difficulty: 2,
        status: Status.TODO,
        owner: 'Jamie',
        children: [],
        completedChildren: 0
    };

    breakdown.addSubtask(task, child1);
    console.log('✅ Manually added subtask: Meet with advisor');
    assert(task.children.length === autoChildren.length + 1, 'Task should have correct number of children after mixed addition');
    
    breakdown.reorderSubtasks(task, [child1, ...autoChildren]);
    console.log('\n📋 Final list of subtasks in order:');
    task.children.forEach((c, idx) => console.log(` ${idx + 1}. ${c.title} (Due: ${c.dueDate.toDateString()})`));
     
    console.log('\n📋 Marking progress...');
    child1.status = Status.DONE;
    breakdown.incrementCompletedChildren(task);
    console.log(`Progress: ${task.completedChildren}/${task.children.length} subtasks complete`);
    assert(task.completedChildren === 1, 'Completed children count should be 1 after incrementing');

    console.log('\n📋 Reverting progress...');
    child1.status = Status.IN_PROGRESS;
    breakdown.decrementCompletedChildren(task);
    console.log(`Progress: ${task.completedChildren}/${task.children.length} subtasks complete`);
}

/* -------------------------------------------------------------------------- */
/* MAIN EXECUTION                                                             */
/* -------------------------------------------------------------------------- */

async function main(): Promise<void> {
    console.log('🎓 SubtaskBreakdown Test Suite');
    console.log('==============================\n');

    try {
        await testManualDecomposition();
        await testLLMDecomposition();
        await testMixedDecomposition();

        console.log('\n🎉 All test cases completed successfully!');
    } catch (error) {
        console.error('❌ Test error:', (error as Error).message);
        process.exit(1);
    }
}

if (require.main === module) {
    main();
}
