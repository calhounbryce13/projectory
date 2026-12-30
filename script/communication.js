'use strict';
import { endpoints } from "./endpoints.js";


const request_to_start_planned_project = async(title, goal, steps) => {
    try{
        let response = await fetch(endpoints.start_project, {
            method : "POST",
            credentials : "include",
            headers : {
                "Content-type": "application/json"
            },
            body : {
                "title": title,
                "goal": goal,
                "tasks": steps
            }
        });
        return (response.status);
    }catch(error){
        console.error(error);
        return false;
    }
}


export { request_to_start_planned_project };
