import React, { useState, useEffect } from 'react';
import { TimeContext } from './TimeContextCore.js';
import { supabase } from '../supabaseClient';

export const TimeProvider = ({ children }) => {
    const [tasks, setTasks] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchTasks();
    }, []);

    const fetchTasks = async () => {
        setLoading(true);
        try {
            const { data: { user }, error: authError } = await supabase.auth.getUser();
            if (authError) throw authError;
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

    return (
        <TimeContext.Provider value={{
            tasks,
            createTask,
            updateTask,
            deleteTask,
            loading,
        }}>
            {children}
        </TimeContext.Provider>
    );
};
