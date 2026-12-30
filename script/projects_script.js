'use strict';
import { endpoints } from "./endpoints.js";
import TEST_PROJECTS from "../db_dev/user_data.js";
import svgs from "./svg.js";
import * as UI from './interface.js';
import * as Comms from './communication.js';

const LOADING_ANIMATION_DELAY = 1000; 
const PROJECTS_PER_PAGE = 3;
const USER_PROJECTS_MATRIX = [];

document.addEventListener("DOMContentLoaded", async() => {
    await system.get_project_data()
    await system.generate_user_projects_page();
    projectCardUI.projectCard_functions();
    system.create_new_project_functionality();
});

const projectCardUI = {
    projectCard_functions : function(){
        projectCardUI.project_card_expansion_functionality();
        projectCardUI.update_project_title_functionality();
        projectCardUI.update_project_goal_functionality();
        projectCardUI.delete_project_functionality();
        projectCardUI.closing_the_editor_functionality();
        projectCardUI.update_task_status_functionality();
    },

    project_card_expansion_functionality : function(){
        const projectToggleButtons = Array.from(document.getElementsByClassName("toggle-expansion"));
        projectToggleButtons.forEach((toggleButton) => {
            this.toggle_element_height(toggleButton.closest(".project-options").closest(".project-title-container").nextElementSibling);
            toggleButton.addEventListener("click", (event) => {
                event.target.closest(".toggle-expansion").classList.toggle("toggle-expansion-show");
                this.toggle_element_height(event.target.closest(".project-options").closest(".project-title-container").nextElementSibling);
            });
        });
    },

    toggle_element_height : function(element){
        if(element.style.maxHeight == "100vh" || !element.style.maxHeight){
            element.style.maxHeight = "0px";
            return;
        }
        element.style.maxHeight = "100vh";
    },

    show_modal_to_edit_a_project : function(event){
        if(localStorage.getItem("Projectory-project-type").toLowerCase() != "complete"){
            const ancestor = event.target.closest(".project-title-container");
            const titleElement = ancestor.querySelector(".project-title");
            localStorage.setItem("Projectory-project-title", JSON.stringify(titleElement.textContent));
            const editModal = Array.from(document.getElementsByClassName('edit-project-modal'))[0];
            const backdrop = Array.from(document.getElementsByClassName('modal-overlay-backdrop'))[0];
            this.populate_editor(event, editModal);
            backdrop.classList.add('modal-overlay-backdrop-show');
            editModal.classList.add('edit-modal-show');
            return;
        }
        system.show_toast("Sorry", "You can't edit a project after it has been completed");
    },

    get_max_height : function(list){
        let max = 0;
        for(let x = 0; x < list.children.length; x++){
            if(list.children[x].scrollHeight > max){
                max = list.children[x].scrollHeight;
            }
        }
        return max;
    },

    toggle_list_height : function(projectResourcesList, i){
        /* 
        DESCRIPTION: Function defined to re-assign the max height of the given 
                    list to expand or contract on click
        INPUT(S): An array of expandable lists from the whole page (array), an index in the list (integer)
        OUTPUT(S): None
        */
        const numChildren = projectResourcesList[i].children.length;
        const heightOfTallestChild = this.get_max_height(projectResourcesList[i]);
        const newMaxHeight = (numChildren * heightOfTallestChild) + 10;
        if(getComputedStyle(projectResourcesList[i]).maxHeight == '0px'){
            projectResourcesList[i].style.maxHeight = newMaxHeight + 'vh';
            return;
        }
        projectResourcesList[i].style.maxHeight = '0px';
    },

    expanded_list_functionality : function(buttonClassName, containerClassName){
        /* 
        DESCRIPTION: Function defined to access all the expansion buttons on the page and apply event listeners
        INPUT(S): class for toggle button(s) to call event listener on (string), class for the container(s) to expand (string)
        OUTPUT(S): None
        */
        let expandProjectButtonList = document.getElementsByClassName(buttonClassName);
        if(expandProjectButtonList){
            expandProjectButtonList = Array.from(expandProjectButtonList);
            const projectList = Array.from(document.getElementsByClassName(containerClassName));
            for(let i = 0; i < expandProjectButtonList.length; i++){
                expandProjectButtonList[i].addEventListener('click', (event)=>{
                    this.toggle_list_height(projectList, i);
                    console.log(event.target);
                    event.target.closest("toggle-button").classList.toggle('toggle-button-expanded');
                });
            }
        }
    },

    start_a_planned_project_functionality : function(){
        const startButtons = document.querySelectorAll('.start-button');
        startButtons.forEach((singleButton) => {
            singleButton.addEventListener('click', (event) => system.show_modal_to_start_planned_project(event));
        });
        this.close_start_modal_functionality();
        this.starting_project();
    },

    close_start_modal_functionality : function(){
        const dismissModal = document.getElementById('start-modal-close');
        dismissModal.addEventListener('click', () => {
            const startProjectModal = Array.from(document.getElementsByClassName('start-project-modal'))[0];
            startProjectModal.classList.remove('start-project-modal-show');
            const textArea = Array.from(document.getElementsByClassName('textarea-start-project-first-step'))[0];
            textArea.value = '';

            const parent = Array.from(document.getElementsByClassName('modal-overlay-backdrop'))[0];
            parent.classList.remove('modal-overlay-backdrop-show');
        });
    },

    starting_project : async() => {
        const startButton = UI.get_element_by_id('start-modal-initiate');
        if(startButton){
            startButton.addEventListener('click', async(event) => {
                const targetButton = event.target;
                const textarea = UI.get_closest_ancestor(targetButton, ".textarea-start-project-first-step");
                if(textarea){
                    if(textarea.value != ""){
                        let title = UI.get_first_descendant(UI.get_closest_ancestor(targetButton, ".project-title-container"), ".project-title");
                        let goal = UI.get_first_descendant(UI.get_closest_ancestor(targetButton, ".project-goal-container"), ".project-goal");
                        if(title && goal){
                            title = title.textContent;
                            goal = goal.textContent;
                            const steps = [];
                            steps.push(textarea.value);
                            const status = await Comms.request_to_start_planned_project(title, goal, steps);
                            switch(status){
                                case 201:
                                    system.show_toast("Success!","Your Planned project was started in the 'Current' section.");
                                    break;
                                case 401:
                                    system.show_toast("Invalid session","Sorry, there was an issue validating your session.");
                                    break;
                                case 500:
                                    system.show_toast("Database error","Sorry, there was an issue with the database while checking pre-conditions.");
                                    break;
                                case 501:
                                    system.show_toast("Database error","Sorry, there was an issue with the database while trying to save your project.");
                                    break;
                                case 409:
                                    system.show_toast("Conflict","There is already a 'Current' project with the same name, please change the title and try again.");
                                    break;
                                case 502:
                                    system.show_toast("Database error","Sorry, an issue occured while trying to move this project to the 'Current' section.");
                                    break;
                                case 503:
                                    system.show_toast("Database error","Sorry, an issue occured while trying to move this project. ");
                                    break;
                                default:
                                    system.show_toast("Project successfully started in the 'Current' section","An issue occured with the database while removing this one, please try to delete it manually.");
                                    break;
                            }
                            return;
                        }
                        return;
                    }
                    system.show_toast("Uh Oh!","Please fill out the first step on the form");
                    return;
                }
                return;
            });
        }
    },

    project_functions : function(){
        /*
        Description: Function defined to facilitate the various functionalities
                    that the user project cards need. 
                    1.) toggling te edit modal
                    2.) expand and contract the lists
                    3.) start a planned project
        Input(s): None
        Output(s): None
        */
        const editProjectButtonList = Array.from(document.getElementsByClassName('edit-button'));
        editProjectButtonList.forEach((button) => {
            button.addEventListener('click', (event) => this.show_modal_to_edit_a_project(event));
        });
        

        if(localStorage.getItem("Projectory-project-type").toLowerCase() == "current"){
            this.expanded_list_functionality('toggle-project-resources', 'project-resources');
            this.expanded_list_functionality('toggle-project-steps', 'project-steps');
        }
        else if(localStorage.getItem("Projectory-project-type").toLowerCase() == 'planned'){
            this.start_a_planned_project_functionality();
        }
    },


    build_page_icons : function(userProjectsArray){
        const numPages = Math.ceil(userProjectsArray.length / PROJECTS_PER_PAGE);
        const statusContainer = document.getElementById("page-status")
        for(let i = 0; i < numPages; i++){
            const pageStatus = document.createElement("div");
            pageStatus.classList.add("page-icon");
            statusContainer.appendChild(pageStatus);
        }
        return numPages;
    },

    populate_project_screen : function(projects){
        /* 
        Description: This is the function to handle the dynamic rendering of the user's 
                    view with their project data.
        Input(s): A list of projects (objects), based on the page they are on (current, planned, or complete)
        Output(s): None
        */
        const userProjectsArray = Array.from(projects);
        if(userProjectsArray.length > 0){
            userProjectsArray.forEach((singleProject, index, array) => system.build_project_card(singleProject, index, array));
            if(localStorage.getItem("Projectory-project-type") == "Complete"){
                const addNewContainer = document.getElementById('add-new-container');
                addNewContainer.style.display = 'none';
            }
            projectCardUI.project_functions();
        }
        return;
    },

    populate_the_title_and_goal : function(projectCard, editModal){
        const title = projectCard.querySelectorAll(".project-title")[0].textContent;
        const goal = projectCard.querySelectorAll(".project-goal")[0].textContent;

        const titleField = editModal.children[2].children[0];
        const goalField = editModal.children[3].children[0];
        titleField.value = title;
        goalField.value = goal;
        setTimeout(() => {
            system.textarea_dynamic_height_functionality();
        }, 500)
    },

    populate_set_of_resources : function(projectCard){
        const ul = projectCard.children[4];
        if(ul){
            (Array.from(ul.children)).forEach((listIndex) => {
                const url = listIndex.children[0].textContent;
                const anchor = document.createElement('a');
                anchor.classList.add('edit-a-project-resource-link');
                anchor.textContent = url;

                const button = document.createElement('button');
                button.classList.add('edit-modal-button');
                button.classList.add('remove-a-project-element-button');
                button.textContent = 'delete';

                const container = document.createElement('div');
                container.classList.add('edit-a-project-resource-container');
                container.appendChild(anchor);
                container.appendChild(button);

                const editIndex = document.createElement('li');
                editIndex.classList.add('project-individual-resource');
                editIndex.appendChild(container);

                const editor = Array.from(document.getElementsByClassName('project-resources-edit-modal'))[0];
                editor.appendChild(editIndex);
            });
        }
    },

    populate_editor : function(event, editModal){
        /* 
        description: Function to populate the edit project modal with the relevant data
        input(s); The clicked event, modal element
        output(s): None
        */
        const projectCard = (event.target).closest(".project-card");
        const editorType = document.getElementById("editor-project-type");
        const projectType = localStorage.getItem("Projectory-project-type");
        const resourcesHeader = Array.from(document.getElementsByClassName("project-section-header"))[0];
        const setOfResources = Array.from(document.getElementsByClassName("project-resources-edit-modal"))[0];
        editorType.textContent = projectType + " ";
        this.populate_the_title_and_goal(projectCard, editModal);
        if(projectType.toLowerCase() == "current"){
            this.populate_set_of_resources(projectCard);
        }else{
            if(setOfResources) setOfResources.remove();
            if(resourcesHeader) resourcesHeader.remove();
        }
    },

    get_the_index_of_a_task : function(checkboxElement){
        const parent = checkboxElement.parentNode.parentNode;
        for(let i = 0; i < (parent.children).length; i++){
            if(parent.children[i].children[1] == checkboxElement){
                return i;
            }
        }
        console.log("error: an unexpected issue occured while getting the index for the task update");
        return null;
    },

    get_the_title_of_the_project : function(checkboxElement){
        const parent = checkboxElement.parentNode.parentNode.parentNode;
        if((parent.children).length > 0){
            return parent.children[1].children[0].textContent;
        }
        console.log("error: unexpected DOM tree positioning");
        return null;
    },

    toggle_respective_text : function(checkbox){
        const sibling = checkbox.parentNode.children[0];
        sibling.classList.toggle('completed-task');
    },

    update_task_status_functionality : function(){
        if(document.getElementsByClassName('subtask-checkbox').length > 0){
            const checkBoxesElements = Array.from(document.getElementsByClassName('subtask-checkbox'));
            checkBoxesElements.forEach((box) => {
                box.addEventListener('change', async(event) => {
                    const checkBox = event.target;
                    const user = await system.fetch_for_user_email();
                    if(user){
                        const index = projectCardUI.get_the_index_of_a_task(checkBox);
                        if(index != null){
                            const projectTitle = projectCardUI.get_the_title_of_the_project(checkBox);
                            if(projectTitle != null){

                                let mark = checkBox.checked ? 1 : 0;
                                let loadingAnimation = false;
                                const timer = setTimeout(() => {
                                    loadingAnimation = system.show_loading();
                                }, LOADING_ANIMATION_DELAY);
                                try{
                                    const response = await fetch(endpoints.taskManager, {
                                        method: "POST",
                                        headers: {
                                            "Content-type": "application/json"
                                        },
                                        body: JSON.stringify({
                                            "userEmail": user,
                                            "projectTitle": projectTitle,
                                            "index": index,
                                            "statusMark": mark
                                        })
                                    });
                                    switch(response.status){
                                        case 200:
                                            this.toggle_respective_text(checkBox);
                                            system.show_toast("Nice", "That step was updated successfully");
                                            break;
                                        case 400:
                                            system.show_toast("Uh Oh", "It looks like there was an issue with the request");
                                            break;
                                        case 500:
                                            show_toast("Uh Oh", "it looks like there was an issue with the server");
                                            break;
                                        default:
                                            console.log("error: an unexpected status code was returned !");
                                            break;
                                    }
                                }catch(error){
                                    console.log(error);
                                    show_toast("sorry :/", "There was an error communicating to the sevrer on that request");
                                }
                                finally{
                                    clearTimeout(timer);
                                    if(loadingAnimation) system.dismiss_loading();
                                }
                                return;
                                
                            }
                            show_toast("Sorry :/", "There was an issue getting the project title for that update");
                            return;
                        }
                        show_toast("Sorry :/", "There was an issue getting the task index for that update");
                        return;
                    }
                    system.show_toast("Sorry :/", "There was an issue validating your email for that update");
                    return;
                });
            });
        }
    },

    request_to_delete_user_project : async(type, title, user) => {
        let animation = false;
        const timer = setTimeout(() => {
            animationInstance = system.show_loading();
            animation = true;
        }, LOADING_ANIMATION_DELAY);
        try{
            let response = await fetch(endpoints.deletion,{
                method: 'DELETE',
                headers:{
                    "Content-Type": "application/json",
                    "x-user-email": user
                },
                body: JSON.stringify({
                    "project_type": type,
                    "project_name": title
                })
            });
            if(response.status == 200) return true;
        }catch(error){
            console.error(error);
        }finally{
            clearTimeout(timer);
            if(animation) system.dismiss_loading(animationInstance);
        }
        return false;
    },

    remove_user_project : async(event) => {
        if(confirm("Are you sure you want to PERMANENTLY delete this project? This cannot be undone.")){
            const user = await system.fetch_for_user_email();
            const title = localStorage.getItem("Projectory-project-title");
            const type = localStorage.getItem("Projectory-project-type");
            const status = await projectCardUI.request_to_delete_user_project(type, title, user);
            if(status){
                system.show_toast("All Done", "That project was successfully removed from your collection");
                setTimeout(() => {
                    window.location.reload();
                }, 2000);
            }
            else{
                show_toast("Uh Oh", "There was an issue removing that project from your collection");
            }
        }
    },

    delete_project_functionality : function(){
        const deleteProjectButton = Array.from(document.getElementsByClassName('delete-project'))[0];
        deleteProjectButton.addEventListener('click', (event) => this.remove_user_project(event));
    },

    clear_the_modal : function(modal){
        const titleField = modal.children[2].children[0];
        const goalField = modal.children[3].children[0];
        titleField.value = '';
        goalField.value = '';
        /* this is to remove the resources from the UI one at a time.
        const container = document.getElementsByClassName('project-resources-edit-modal')[0];
        const children = Array.from(container.children);
        
        children.forEach(child => {
            if (!child.classList.contains('project-add-new-text')) {
                child.remove();
            }
        });
        */
    },

    remove_project_editor : function(){
        const editModal = Array.from(document.getElementsByClassName('edit-project-modal'))[0];
        projectCardUI.clear_the_modal(editModal);
        const backdrop = Array.from(document.getElementsByClassName('modal-overlay-backdrop'))[0];
        backdrop.classList.remove('modal-overlay-backdrop-show');
        editModal.classList.remove('edit-modal-show');
    },

    closing_the_editor_functionality : function(){
        const closeTheEditorButton = Array.from(document.getElementsByClassName('close-project-editor'))[0];
        closeTheEditorButton.addEventListener('click', this.remove_project_editor);
    },

    is_not_empty : function(field){
        if(field.trim() == '') return false;
        return true;
    },

    is_unique_title : function(title){
        const projectCards = Array.from(document.getElementsByClassName('project-card'));
        for(let i = 0; i < projectCards.length; i++){
            console.log(projectCards[i].children[1].children[0])
            if(((projectCards[i].children[1].children[0].textContent).toLowerCase()).trim() == (title.toLowerCase()).trim()){
                return false;
            }
        }
        return true;
    },

    request_to_update_project_title : async(email, newTitle) => {
        let animation = false;
        const timer = setTimeout(() => {
            animation = system.show_loading();
        }, LOADING_ANIMATION_DELAY)
        try{
            const response = await fetch(endpoints.titleUpdate, {
                method: "PUT",
                headers: {
                    "Content-type":"application/json"
                },
                body: JSON.stringify({
                    "user": email,
                    "category":localStorage.getItem("Projectory-project-type"),
                    "old-title": localStorage.getItem("Projectory-project-title"),
                    "new-title": newTitle
                })
            });
            switch(response.status){
                case 200:
                    show_toast("All Good :)","Your new title has been saved !");
                    setTimeout(() => {
                        window.location.reload();
                    }, 1500);
                    return;
                case 400:
                    show_toast("Uh Oh :/","There seems to have been an issue with that request, please try again");
                    break;
                case 500:
                    show_toast("Uh Oh :/","There seems to have been an isse with the server, please try again");
                    break;
                default:
                    show_toast("Uh Oh :/","An unexpected error occurred, please try again");
            }
        }catch(error){
            console.log(error);
            show_toast("Sorry", "There seems to have been an issue sending that request, please try again");
        }finally{
            clearTimeout(timer);
            if(animation) system.dismiss_loading(animation);
        }
    },

    update_project_title_functionality : function(){
        const updateButton = document.getElementById('update-title');
        updateButton.addEventListener('click', async(event) => {
            const textarea = document.getElementById('name-of-project-to-edit');
            if(projectCardUI.is_not_empty(textarea.value)){
                if(projectCardUI.is_unique_title(textarea.value)){
                    const email = await fetch_for_user_email();
                    projectCardUI.request_to_update_project_title(email, textarea.value);
                    return;
                }
                system.show_toast("Uh Oh", "There is another project with this title already, please try again");
                return;
            }
            system.show_toast("Uh Oh", "This field can't be empty, please add some text");
            return;
        })
    },

    request_to_update_project_goal : async(email, newGoal) => {
        let animation = false;
        const timer = setTimeout(() => {
            animation = system.show_loading();
        }, LOADING_ANIMATION_DELAY)
        try{
            const response = await fetch(endpoints.goalUpdate, {
                method: "PUT",
                headers: {
                    "Content-type":"application/json"
                },
                body: JSON.stringify({
                    "user": email,
                    "category":localStorage.getItem("Projectory-project-type"),
                    "title": localStorage.getItem("Projectory-project-title"),
                    "new-goal": newGoal
                })
            });
            switch(response.status){
                case 200:
                    show_toast("All Good :)","Your new goal has been saved !");
                    setTimeout(() => {
                        window.location.reload();
                    }, 1500);
                    return;
                case 400:
                    show_toast("Uh Oh :/","There seems to have been an issue with that request, please try again");
                    break;
                case 500:
                    show_toast("Uh Oh :/","There seems to have been an isse with the server, please try again");
                    break;
                default:
                    show_toast("Uh Oh :/","An unexpected error occurred, please try again");
            }
        }catch(error){
            console.log(error);
            show_toast("Sorry", "There seems to have been an issue sending that request, please try again");
        }finally{
            clearTimeout(timer);
            if(animation) system.dismiss_loading(animation);
        }
    },

    update_project_goal_functionality : function(){
        const updateButton = document.getElementById('update-goal');
        updateButton.addEventListener('click', async(event) => {
            const textarea = document.getElementById('goal-of-project-to-edit');
            if(system.is_not_empty(textarea.value)){
                const email = await system.fetch_for_user_email();
                projectCardUI.request_to_update_project_goal(email, textarea.value);
                return;
            }
            system.show_toast("Uh Oh", "This field can't be empty, please add some text");
            return;
        })
    },

};

const system = {
    /*
    Description: This is the system component of the frontend that handles anything
                that is not specific to a page or single UI component. 
     */
    get_project_data : async() => {
        let numPages;
        if(!(location.hostname == "127.0.0.1")){
            try{
                let projects = await system.send_a_request_to_get_user_projects();
                if(!projects) return;
                let userProjects = await projects.json();
                userProjects = Array.from(userProjects);
                numPages = projectCardUI.build_page_icons(userProjects);
                //todo: populate the project matrix here. then pass the matrix index that is in localstorage into populate_project() in place of the entire array
                //const singlePage = populate_project_matrix(numPages, userProjects);
                projectCardUI.populate_project_screen(userProjects);
            }catch(error){
                console.log(error);
                system.show_toast("Uh Oh", "There was an error fetching your project data, please try again");
                return;
            }
        }
        else{
            console.log("DEV MODE");
            const projectType = localStorage.getItem("Projectory-project-type").toLowerCase();
            const devProjects = (TEST_PROJECTS["testUser"])[projectType];
            numPages = projectCardUI.build_page_icons(devProjects);
            //todo: populate the project matrix here. then pass the matrix index that is in localstorage into populate_project() in place of the entire array
            //const singleDevPage = populate_project_matrix(numPages, userProjects);
            projectCardUI.populate_project_screen(devProjects);
        }
        system.page_navigation_functionality(numPages);
    },

    populate_project_matrix : function(numPages, userProjects){

        //todo: need to be able to return a single index in the matrix... need to set local storage before this
        let projectCounter = 0;
        for(let i = 0; i < numPages; i++){
            USER_PROJECTS_MATRIX.push([]);
            let localCounter = 0;
            do{
                USER_PROJECTS_MATRIX[numPages].push(userProjects[projectCounter]);
                projectCounter++;
                localCounter++;
            }while(localCounter <= (PROJECTS_PER_PAGE - 1));
            console.log(USER_PROJECTS_MATRIX);
        }
    },































    page_navigation_functionality : function(numPages){
        if(!(localStorage.getItem("Projectory-page-index"))){
            localStorage.setItem("Projectory-page-index", 0);
        }
        const pageIndex = Number(localStorage.getItem("Projectory-page-index"));
        const pageIcons = UI.get_element_by_id("page-status");
        if(pageIcons){
            if(UI.class_list_add(Array.from(pageIcons.children)[pageIndex], "on-page")){
                const rightButton = UI.get_element_by_id("right");
                const leftButton = UI.get_element_by_id("left");
                if(rightButton && leftButton){
                    rightButton.addEventListener("click", () => system.navigate_pages(true, numPages));
                    leftButton.addEventListener("click", () => system.navigate_pages(false, numPages));
                    return;
                }
                return;
            }
            return;
        }
        return;
    },

    navigate_pages : function(boolean, numPages){
        //todo: reset the view after clearing the necessary conditions
        const pageStatusContainer = UI.get_element_by_id("page-status");
        if(pageStatusContainer){
            const pageIndicators = Array.from(pageStatusContainer.children);
            const currentIndex = Number(localStorage.getItem("Projectory-page-index"));
            if(UI.class_list_remove(pageIndicators[currentIndex], "on-page")){
                const nextIndex = (boolean) ?
                (
                    (currentIndex >= (numPages - 1)) ?
                    0 : 
                    (currentIndex + 1)
                ) :
                (
                    (currentIndex <= 0) ?
                    (numPages - 1) :
                    (currentIndex - 1)
                );
                if(UI.class_list_add(pageIndicators[nextIndex], "on-page")){
                    localStorage.setItem("Projectory-page-index", nextIndex);
                    return;
                }
                return;
            }
            return;
        }
        return;
    },

    clear_projects_view : function(){
        const parent = Array.from(document.getElementsByClassName("user-projects"))[0];
        Array.from(parent.children).forEach((child) => {
            parent.removeChild(child);
        });
    },

    show_modal_to_start_planned_project : function(event){
        system.populate_modal_to_start_planned_project(event);
        const parent = Array.from(document.getElementsByClassName('modal-overlay-backdrop'))[0];
        parent.classList.add('modal-overlay-backdrop-show');
        const startProjectModal = Array.from(document.getElementsByClassName('start-project-modal'))[0];
        startProjectModal.classList.add('start-project-modal-show');
        system.textarea_dynamic_height_functionality();
    },

    populate_modal_to_start_planned_project : function(event){
        const title = event.target.parentNode.parentNode.children[1].children[0].textContent;
        const goal = event.target.parentNode.parentNode.children[2].children[0].textContent;
        const modal = Array.from(document.getElementsByClassName('start-project-modal'))[0];
        modal.children[1].children[0].textContent = title;
        modal.children[2].children[0].textContent = goal;
    },

    insert_spacer : function(parentContainer){
        const spacer = document.createElement('div');
        spacer.classList.add('spacer');
        parentContainer.appendChild(spacer);
    },

    send_a_request_to_get_user_projects : async()=>{
        let animationInstance = false;
        const timer = setTimeout(() => {
            animationInstance = system.show_loading();
        });
        let projects;
        try{
            const projectType = localStorage.getItem("Projectory-project-type").toLowerCase();
            projects = await fetch(endpoints.projects_view,{
                headers:{
                    "Content-type": "application/json"
                },
                credentials: 'include',
                method: 'POST',
                body: JSON.stringify({"project-type": projectType})
            });
        }catch(error){
            console.log(error);
        }finally{
            clearTimeout(timer);
            if(animationInstance) system.dismiss_loading(animationInstance);
            switch(projects.status){
                case 200:
                    return projects;
                default:
                    return false;
            }
        }
    },

    send_request_to_make_current_project : async(title, goal, steps) => {
        const animationInstance = system.show_loading();
        try{
            let response = await fetch(endpoints.current_projects_generator,{
                method: "POST",
                credentials: "include",
                headers:{
                    "Content-type": "application/json"
                },
                body:JSON.stringify({
                    "title": title,
                    "goal": goal,
                    "tasks": steps
                })
            });
            switch(response.status){
                case 201:
                    system.show_toast("Perfect!","new current project has been saved");
                    return true;
                case 400:
                    system.show_toast("Uh Oh","There seems to have been an issue with the request body");
                    return false;
                case 401:
                    system.show_toast("Uh Oh","You are NOT authorized to modify this resource");
                    return false;
                case 409:
                    system.show_toast("Uh Oh","A project with this name already exists in the same section");
                    return false;
                case 500:
                    system.show_toast("Uh Oh","There was an internal server issue, please try again");
                    return false;
                default:
                    break;
            };
        }catch(e){
            console.error(e);
        }finally{
            system.dismiss_loading(animationInstance);
        }
        system.show_toast("Uh Oh!", "there seems to have been an issue submitting your project, please try again");
        return false;
    },

    fetch_for_user_email : async()=>{
        const animationInstance = system.show_loading();
        try{
            let response = await fetch(endpoints.user_email, {
                method: 'GET',
                credentials: 'include'
            });
            if(response.status == 200){
                return await response.json();
            }
        }catch(error){
            console.log(error);
        }finally{
            system.dismiss_loading(animationInstance);
        }
        return false;
    },

    build_parent_container : function(){
        const parent = document.createElement('div');
        parent.classList.add('project-card');
        return parent;
    },

    build_project_options : function(){
        const container = document.createElement("div");
        container.classList.add("project-options");

        const editButton = document.createElement('button');
        editButton.classList.add('edit-button');
        editButton.title = "open editor";

        editButton.innerHTML = svgs.editPencilSVG;

        const toggleExpansion = document.createElement('div');
        toggleExpansion.classList.add('toggle-expansion');
        toggleExpansion.title = "hide/show details";
        toggleExpansion.innerHTML = svgs.toggleArrowSVG;


        container.appendChild(editButton);
        container.appendChild(toggleExpansion);
        return container;
    },

    build_content_header : function(text){
        const container = document.createElement("div");
        container.textContent = text;
        container.classList.add("content-header");
        return container;
    },

    build_title : function(singleProject){
        const projectTitle = document.createElement('p');
        projectTitle.classList.add('project-title');
        projectTitle.textContent = singleProject.title;

        const projectOptions = system.build_project_options();

        const container = document.createElement('div');
        container.classList.add('project-title-container');

        container.appendChild(projectTitle);
        container.appendChild(projectOptions);

        return container;
    },

    build_goal : function(singleProject){
        const projectGoal = document.createElement('p');
        projectGoal.classList.add('project-goal');
        projectGoal.textContent = singleProject.goal;

        const container = document.createElement('div');
        container.classList.add('project-goal-container');
        container.appendChild(projectGoal);

        return container;
    },

    build_section_header : function(sectionText, toggleClassName){
        const sectionHeaderText = document.createElement('p');
        sectionHeaderText.classList.add('project-section-text');
        sectionHeaderText.textContent = sectionText;

        const toggleButton = document.createElement('button'); 
        toggleButton.classList.add('toggle-button');
        toggleButton.innerHTML = svgs.toggleArrowSVG;
        toggleButton.classList.add(toggleClassName);

        const container = document.createElement('div');
        container.classList.add('project-section-header');
        container.appendChild(sectionHeaderText);
        container.appendChild(toggleButton);

        return container;
    },

    build_single_resource : function(singleResource, listOfResources){
        const listIndexElement = document.createElement('li');
        listIndexElement.classList.add('project-individual-resource');

        const anchor = document.createElement('a');
        anchor.classList.add('project-resource-link');
        anchor.target = '_blank';
        anchor.textContent = singleResource;
        anchor.href = singleResource;
        listIndexElement.appendChild(anchor);
        listOfResources.appendChild(listIndexElement);
    },

    build_resources : function(singleProject){
        const listOfResources = document.createElement('ul');
        listOfResources.classList.add('project-resources');
        singleProject.links.forEach((singleResource) => this.build_single_resource(singleResource, listOfResources));
        return listOfResources;
    },

    build_single_subtask : function(singleSubtask, listOfSteps){
        const listIndexElement = document.createElement('li');
        listIndexElement.classList.add('project-individual-subtask');

        const subtaskText = document.createElement('p');
        subtaskText.classList.add('project-subtask-text');
        subtaskText.textContent = singleSubtask.task_description;

        const checkBox = document.createElement('input');
        checkBox.classList.add('subtask-checkbox');
        checkBox.type = 'checkbox';
        checkBox.name = 'task';
        checkBox.title = "check/uncheck task";
        if(singleSubtask.is_complete){
            subtaskText.classList.add('completed-task');
            checkBox.checked = true;
        } 
        listIndexElement.appendChild(subtaskText);
        listIndexElement.appendChild(checkBox);
        listOfSteps.appendChild(listIndexElement);
    },

    build_subtasks : function(singleProject){
        const listOfSteps = document.createElement('ol');
        listOfSteps.classList.add('project-steps');
        singleProject.tasks.forEach((singleSubtask) => this.build_single_subtask(singleSubtask, listOfSteps));
        return listOfSteps;

    },

    build_project_start_container : function(){
        const projectStartContainer = document.createElement('div');
        projectStartContainer.classList.add('start-button-container');
        
        const projectStartButton = document.createElement('button');
        projectStartButton.classList.add('start-button');
        projectStartButton.classList.add('yellow-button');
        projectStartButton.textContent = 'start';
        projectStartContainer.appendChild(projectStartButton);
        return projectStartContainer;
    },

    build_project_card : function(singleProject, index, array){
        const parent = system.build_parent_container();
        parent.appendChild(system.build_content_header("Title:"));
        const title = this.build_title(singleProject);
        parent.appendChild(title);
        const dynamic_container = document.createElement("div");
        dynamic_container.classList.add("dynamic-container");
        dynamic_container.appendChild(system.build_content_header("Goal:"))
        const goal = this.build_goal(singleProject);
        dynamic_container.appendChild(goal);
        if(singleProject.links){
            if(singleProject.links.length > 0){
                const sectionHeader = this.build_section_header('Resources','toggle-project-resources');
                dynamic_container.appendChild(sectionHeader);
                const resources = this.build_resources(singleProject);
                dynamic_container.appendChild(resources);
            }
        }
        if(singleProject.tasks){
            if(singleProject.tasks.length > 0){
                const sectionHeader = this.build_section_header('Steps','toggle-project-steps');
                dynamic_container.appendChild(sectionHeader);
                const subtaskSection = this.build_subtasks(singleProject);
                dynamic_container.appendChild(subtaskSection);
            }
        }
        if(localStorage.getItem("Projectory-project-type") == "Planned"){
            const startProjectOption = system.build_project_start_container();
            dynamic_container.appendChild(startProjectOption);
        }
        parent.appendChild(dynamic_container);
        Array.from(document.getElementsByClassName('user-projects'))[0].appendChild(parent);
        if(index < array.length - 1){
            system.insert_spacer(document.getElementsByClassName('user-projects')[0]);
        }
    },

    dismiss_loading : function(animationInstance){
        const animation = document.getElementById('lottie-loading-animation');
        const animationContainer = document.getElementById('lottie-parent');
        animation.style.display = 'none';
        animationContainer.style.display = 'none';
        animationInstance.destroy();
    },

    show_loading : function(){
        const animation = document.getElementById('lottie-loading-animation');
        const animationContainer = document.getElementById('lottie-parent');

        animationContainer.style.display = 'flex';
        animation.style.display = 'flex';
        return lottie.loadAnimation({
            container: animation,
            renderer: 'svg',
            loop: true,
            autoplay: true,
            path: '../projectory/icons/Loading_sand_clock.json'
        });

    },

    show_toast : function(header, message){
        Array.from(document.getElementsByClassName('toast-subject'))[0].textContent = header;
        Array.from(document.getElementsByClassName('toast-mssg'))[0].textContent = message;
        const toast = Array.from(document.getElementsByClassName('notification'))[0];
        setTimeout(()=>{
            toast.classList.add('toast-show');
            setTimeout(()=>{
                toast.classList.remove('toast-show');
                Array.from(document.getElementsByClassName('toast-subject'))[0].textContent = '';
                Array.from(document.getElementsByClassName('toast-mssg'))[0].textContent = '';
            }, 7000);
        }, 500);
    },

    textarea_dynamic_height_functionality : function(){
        const textareas = Array.from(document.getElementsByClassName('dynamic-height-textarea'));
        textareas.forEach(textarea => {
            textarea.style.height = 'auto';
            textarea.style.height = textarea.scrollHeight + 'px'; 
            textarea.addEventListener('input', () => {
                textarea.style.height = 'auto';
                textarea.style.height = textarea.scrollHeight + 'px';
            });
        });
    },

    create_new_project_functionality : function(){
        system.new_project_form_display_functionality();
        const formsContainer = document.getElementsByClassName('add-project-form');
        if(formsContainer.length > 0){
            const form = Array.from(formsContainer)[0].children[0];
            form.addEventListener('submit', async(event) => {
                event.preventDefault();
                if((form.elements['project-title'].value == "") || (form.elements['project-goal'].value == "")){
                    system.show_toast("Uh Oh!", "please fill out the entire form!");
                    return;
                }
                const projectType = String(localStorage.getItem("Projectory-project-type")).toLowerCase();
                if(projectType == "planned"){
                    let response;
                    const animationInstance = system.show_loading();
                    try{
                        response = await fetch(endpoints.planned_projects_generator,{
                            method: "POST",
                            headers:{
                                "Content-type": "application/json"
                            },
                            body: JSON.stringify({
                                "title": form.elements['project-title'].value,
                                "goal": form.elements['project-goal'].value
                            }),
                            credentials:'include'
                        });
                        switch(response.status){
                            case 201:
                                system.show_toast("Perfect!", "your new planned project has been saved.");
                                form.elements['project-title'].value = "";
                                form.elements['project-goal'].value = "";
                                this.toggle_the_new_project_form();
                                this.clear_projects_view();
                                this.get_project_data();
                                return;
                            case 400:
                                system.show_toast("Uh Oh", "invalid request body");
                                return;
                            case 401:
                                system.show_toast("Uh Oh", "invalid user session");
                                return;
                            case 403:
                                system.show_toast("Uh Oh", "It looks like a project with this name already exists in the same section");
                                return;
                            case 404:
                                system.show_toast("Uh Oh", "user not found");
                                return;
                            case 500:
                                system.show_toast("Uh Oh", "There was an issue connecting to the database to confirm your account. Please try again.");
                                return;
                            case 502:
                                system.show_toast("Uh Oh", "There was an issue connecting to the database to save your project. Please try again.");
                                return;
                            default:
                                system.show_toast("Uh Oh", "There was an unexpected issue, please try again");
                                break;
                        }
                    }catch(error){
                        console.error(error);
                    }finally{
                        system.dismiss_loading(animationInstance);
                    }
                }
                else{
                    const inputs = Array.from(document.getElementsByClassName('subtask-input'));
                    if(inputs[0].value == ""){
                        system.show_toast("Uh Oh!","Please fill out at least the first subtask!");
                        return;
                    }
                    const taskList = system.create_list_of_tasks(inputs);
                    let response;
                    const animationInstance = system.show_loading();
                    try{
                        response = await fetch(endpoints.current_projects_generator,{
                            method: "POST",
                            credentials: "include",
                            headers:{
                                "Content-type": "application/json"
                            },
                            body:JSON.stringify({
                                "title": form.elements['project-title'].value,
                                "goal": form.elements['project-goal'].value,
                                "tasks": taskList
                            })
                        });
                    }catch(error){
                        console.error(error);
                    }finally{
                        system.dismiss_loading(animationInstance);
                    }
                    if(response){
                        if(response.status == 200){
                            system.show_toast("Perfect!","new current project has been saved");
                            window.location.reload();
                            return;
                        }
                    }
                    system.show_toast("Uh Oh!", "there seems to have been an issue submitting your project, please try again");
                }
            });
        }
    },

    create_list_of_tasks : function(inputs){
        let res = [];
        for(let i = 0; i < inputs.length; i++){
            if(inputs[i].value != ""){
                res.push(inputs[i].value);
            }
        }
        return res;
    },

    new_project_form_display_functionality : function(){
        const buttons = document.getElementsByClassName('add-new');
        console.log(Array.from(buttons)[0]);
        if(buttons.length > 0){
            const addNewProjectButton = Array.from(buttons)[0];
            addNewProjectButton.addEventListener('click', (event) => system.toggle_the_new_project_form(event));

            const closeButton = document.getElementById("close-add-project-form");
            closeButton.addEventListener("click", (event) => system.toggle_the_new_project_form(event));
        }
    },

    toggle_the_new_project_form : function(event){
        const container = Array.from(document.getElementsByClassName('add-project-form'))[0];
        container.classList.toggle('project-form-show');
    },

    generate_user_projects_page : async() => {
        system.update_header_text();
        system.new_project_populate_form();
    },

    update_header_text : function(){
        const header = document.getElementsByTagName('h2')[0];
        header.textContent = `My ${localStorage.getItem("Projectory-project-type")} Projects`;
    },

    new_project_populate_form : function(){
        const projectType = localStorage.getItem("Projectory-project-type").toLowerCase();
        const sectionName = document.getElementById("new-project-section-name");
        sectionName.textContent = projectType
        if(projectType != "planned"){
            system.add_fields_for_subtasks();
            return;
        }
    },

    add_fields_for_subtasks : function(){
        const fieldset = document.getElementById('project-fieldset');
        if(fieldset){
            fieldset.appendChild(system.build_subtask_container());
            fieldset.appendChild(system.build_add_more_container());
        }
    },

    build_subtask_container : function(){
        const container = document.createElement('div');
        container.id = 'project-form-subtasks';
        container.classList.add('container');
        container.appendChild(system.build_new_subtask());
        return container;
    },

    build_new_subtask : function(){
        const label = document.createElement('label');
        label.textContent = 'subtask';
        const input = document.createElement('textarea');
        input.classList.add('subtask-input');

        const parentContainer = document.createElement('div');
        parentContainer.classList.add('container');
        parentContainer.classList.add('new-subtask');
        parentContainer.appendChild(label);
        parentContainer.appendChild(input);

        return parentContainer;
        
    },
    
    build_add_more_container : function(){
        const button = document.createElement('button');
        button.type = 'button';
        button.id = 'project-form-add-more';

        const parent = document.createElement('div');
        parent.classList.add('container');
        parent.id = 'project-form-add-more-container';
        parent.appendChild(button);

        return parent;
    }
};