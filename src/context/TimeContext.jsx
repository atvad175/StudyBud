import React, { useState, useEffect } from 'react';
import { TimeContext } from './TimeContextCore.js';
import { supabase } from '../supabaseClient';

const BLOCK_TYPE = 'time_block';
const BLOCK_CATEGORIES = ['study', 'revision', 'homework', 'reading', 'break', 'other'];
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const normalizeBlockRow = (row) => {
    const content = row?.content && typeof row.content === 'object' ? row.content : {};
    if (typeof content.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(content.date)) return null;
    if (!TIME_PATTERN.test(content.start || '') || !TIME_PATTERN.test(content.end || '')) return null;
    return {
        id: row.id,
        created_at: row.created_at,
        date: content.date,
        start: content.start,
        end: content.end,
        title: typeof content.title === 'string' && content.title.trim() ? content.title.trim().slice(0, 120) : 'Study block',
        category: BLOCK_CATEGORIES.includes(content.category) ? content.category : 'study',
        notes: typeof content.notes === 'string' ? content.notes.slice(0, 500) : '',
    };
};

const cleanBlock = (block) => {
    const title = typeof block?.title === 'string' ? block.title.trim().slice(0, 120) : '';
    const date = typeof block?.date === 'string' ? block.date : '';
    const start = typeof block?.start === 'string' ? block.start : '';
    const end = typeof block?.end === 'string' ? block.end : '';
    const category = BLOCK_CATEGORIES.includes(block?.category) ? block.category : 'study';
    const notes = typeof block?.notes === 'string' ? block.notes.trim().slice(0, 500) : '';

    if (!title) throw new Error('Add a name for this time block.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Pick a day for this time block.');
    if (!TIME_PATTERN.test(start) || !TIME_PATTERN.test(end)) throw new Error('Pick a start and end time.');
    if (end <= start) throw new Error('The end time must be after the start time.');

    return { title, date, start, end, category, notes };
};

export const TimeProvider = ({ children }) => {
    const [tasks, setTasks] = useState([]);
    const [blocks, setBlocks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [blocksLoading, setBlocksLoading] = useState(true);

    useEffect(() => {
        fetchTasks();
        fetchBlocks();
    }, []);

    const fetchTasks = async () => {
        setLoading(true);
        try {
            // Read the local session for page-load reads so the list does not wait
            // behind a queue of auth user checks. Row-level security still protects the query.
            const { data: { session }, error: authError } = await supabase.auth.getSession();
            if (authError) throw authError;
            const user = session?.user;
            if (!user) {
                setTasks([]);
                return;
            }

            const { data, error } = await supabase
                .from('tasks')
                .select('*')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false })
                .limit(200);

            if (error) throw error;
            setTasks(data || []);
        } catch (error) {
            console.error('Error fetching tasks:', error);
            setTasks([]);
        } finally {
            setLoading(false);
        }
    };

    const fetchBlocks = async () => {
        setBlocksLoading(true);
        try {
            const { data: { session }, error: authError } = await supabase.auth.getSession();
            if (authError) throw authError;
            const user = session?.user;
            if (!user) {
                setBlocks([]);
                return;
            }

            const { data, error } = await supabase
                .from('mind_logs')
                .select('id, created_at, content')
                .eq('user_id', user.id)
                .eq('type', BLOCK_TYPE)
                .order('created_at', { ascending: false })
                .limit(500);

            if (error) throw error;
            setBlocks((data || []).map(normalizeBlockRow).filter(Boolean));
        } catch (error) {
            console.error('Error fetching calendar blocks:', error?.code || 'unknown');
            setBlocks([]);
        } finally {
            setBlocksLoading(false);
        }
    };

    const createTask = async (taskData) => {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) throw new Error('Sign in to save tasks.');

        const tempId = Date.now();
        const payload = {
            difficulty: 'Medium',
            emotional_friction: 'Low',
            time_estimate: 25,
            cognitive_type: 'Study',
            ...taskData,
            user_id: user.id,
            status: taskData.status || 'Planned',
        };
        const optimisticTask = { ...payload, id: tempId, created_at: new Date() };
        setTasks(prev => [optimisticTask, ...prev]);

        try {
            const { data, error } = await supabase
                .from('tasks')
                .insert([payload])
                .select()
                .single();

            if (error) throw error;
            setTasks(prev => prev.map(task => task.id === tempId ? data : task));
            return data;
        } catch (error) {
            setTasks(prev => prev.filter(task => task.id !== tempId));
            console.error('Error creating task:', error);
            throw error;
        }
    };

    const updateTask = async (id, updates) => {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) throw new Error('Sign in to update tasks.');

        const previous = tasks.find(task => String(task.id) === String(id));
        if (!previous || String(previous.user_id) !== String(user.id)) {
            throw new Error('That task is not available in this account. Refresh and try again.');
        }
        const safeUpdates = { ...updates };
        delete safeUpdates.id;
        delete safeUpdates.user_id;
        setTasks(prev => prev.map(task => String(task.id) === String(id) ? { ...task, ...safeUpdates } : task));

        try {
            const { data, error } = await supabase
                .from('tasks')
                .update(safeUpdates)
                .eq('id', id)
                .eq('user_id', user.id)
                .select('id')
                .maybeSingle();

            if (error) throw error;
            if (!data) throw new Error('The task was not updated. Refresh and try again.');
            return true;
        } catch (error) {
            setTasks(prev => prev.map(task => String(task.id) === String(id) ? previous : task));
            console.error('Error updating task:', error?.code || 'unknown');
            throw error;
        }
    };

    const deleteTask = async (id) => {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) throw new Error('Sign in to delete tasks.');

        const previous = tasks.find(task => String(task.id) === String(id));
        if (!previous || String(previous.user_id) !== String(user.id)) {
            throw new Error('That task is not available in this account. Refresh and try again.');
        }
        setTasks(prev => prev.filter(task => String(task.id) !== String(id)));
        try {
            const { data, error } = await supabase
                .from('tasks')
                .delete()
                .eq('id', id)
                .eq('user_id', user.id)
                .select('id')
                .maybeSingle();
            if (error) throw error;
            if (!data) throw new Error('The task was not deleted. Refresh and try again.');
            return true;
        } catch (error) {
            setTasks(prev => prev.some(task => String(task.id) === String(id)) ? prev : [previous, ...prev]);
            console.error('Error deleting task:', error?.code || 'unknown');
            throw error;
        }
    };

    // Calendar blocks are stored as typed JSON logs so the feature works with the
    // existing account-owned table and row-level security, without a new table.
    const createBlock = async (blockData) => {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) throw new Error('Sign in to save calendar blocks.');

        const content = cleanBlock(blockData);
        const tempId = `temp-${Date.now()}`;
        const optimistic = { ...content, id: tempId, created_at: new Date().toISOString() };
        setBlocks(prev => [optimistic, ...prev]);

        try {
            const { data, error } = await supabase
                .from('mind_logs')
                .insert([{ user_id: user.id, type: BLOCK_TYPE, content, tags: ['time_block', 'calendar'] }])
                .select('id, created_at, content')
                .single();
            if (error) throw error;
            const saved = normalizeBlockRow(data);
            if (!saved) throw new Error('The calendar block could not be saved. Please try again.');
            setBlocks(prev => prev.map(item => (item.id === tempId ? saved : item)));
            return saved;
        } catch (error) {
            setBlocks(prev => prev.filter(item => item.id !== tempId));
            console.error('Error saving calendar block:', error?.code || 'unknown');
            throw error;
        }
    };

    const updateBlock = async (id, updates) => {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) throw new Error('Sign in to update calendar blocks.');

        const previous = blocks.find(block => String(block.id) === String(id));
        if (!previous) throw new Error('That block is no longer available. Refresh and try again.');

        const { id: _id, created_at: _created, ...currentContent } = previous;
        const content = cleanBlock({ ...currentContent, ...updates });
        setBlocks(prev => prev.map(block => (String(block.id) === String(id) ? { ...block, ...content } : block)));

        try {
            const { data, error } = await supabase
                .from('mind_logs')
                .update({ content })
                .eq('id', id)
                .eq('user_id', user.id)
                .eq('type', BLOCK_TYPE)
                .select('id, created_at, content')
                .maybeSingle();
            if (error) throw error;
            if (!data) throw new Error('The block was not updated. Refresh and try again.');
            const saved = normalizeBlockRow(data);
            if (saved) setBlocks(prev => prev.map(block => (String(block.id) === String(id) ? saved : block)));
            return true;
        } catch (error) {
            setBlocks(prev => prev.map(block => (String(block.id) === String(id) ? previous : block)));
            console.error('Error updating calendar block:', error?.code || 'unknown');
            throw error;
        }
    };

    const deleteBlock = async (id) => {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) throw new Error('Sign in to delete calendar blocks.');

        const previous = blocks.find(block => String(block.id) === String(id));
        if (!previous) throw new Error('That block is no longer available. Refresh and try again.');
        setBlocks(prev => prev.filter(block => String(block.id) !== String(id)));

        try {
            const { data, error } = await supabase
                .from('mind_logs')
                .delete()
                .eq('id', id)
                .eq('user_id', user.id)
                .eq('type', BLOCK_TYPE)
                .select('id')
                .maybeSingle();
            if (error) throw error;
            if (!data) throw new Error('The block was not deleted. Refresh and try again.');
            return true;
        } catch (error) {
            setBlocks(prev => (prev.some(block => String(block.id) === String(id)) ? prev : [previous, ...prev]));
            console.error('Error deleting calendar block:', error?.code || 'unknown');
            throw error;
        }
    };

    return (
        <TimeContext.Provider value={{
            tasks,
            createTask,
            updateTask,
            deleteTask,
            loading,
            blocks,
            blocksLoading,
            createBlock,
            updateBlock,
            deleteBlock,
        }}>
            {children}
        </TimeContext.Provider>
    );
};
