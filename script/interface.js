'use strict';

const get_element_by_id = function(id){
    try{
        return document.getElementById(id);
    }catch(error){
        console.error(error);
        return false;
    }
}

const class_list_remove = function(element, className){
    try{
        element.classList.remove(className);
        return true;
    }catch(error){
        console.error(error);
        return false;
    }
}

const class_list_add = function(element, className){
    try{
        element.classList.add(className);
        return true;
    }catch(error){
        console.error(error);
        return false;
    }
}

export { get_element_by_id, class_list_remove, class_list_add }