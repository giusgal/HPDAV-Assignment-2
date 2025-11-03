import './Scatterplot.css'
import {useEffect, useRef} from 'react';
import ScatterplotD3 from './Scatterplot-d3';
import { visualizationConfig } from '../visualizationConfig';

// TODO: import action methods from reducers

function ScatterplotContainer({scatterplotData, xAttribute, yAttribute, selectedItems, selectionSource, scatterplotControllerMethods}){

    // every time the component re-render
    useEffect(()=>{
        // console.log("ScatterplotContainer useEffect (called each time scatterplot re-renders)");
    }); // if no dependencies, useEffect is called at each re-render

    const divContainerRef=useRef(null);
    const scatterplotD3Ref = useRef(null)

    const getChartSize = function(){
        const { width, height } = visualizationConfig.scatterplot;
        return { width, height };
    }

    // did mount called once the component did mount
    useEffect(()=>{
        console.log("ScatterplotContainer useEffect [] called once the component did mount");
        const scatterplotD3 = new ScatterplotD3(divContainerRef.current);
        scatterplotD3.create({size:getChartSize()});
        scatterplotD3Ref.current = scatterplotD3;
        return ()=>{
            // did unmout, the return function is called once the component did unmount (removed for the screen)
            console.log("ScatterplotContainer useEffect [] return function, called when the component did unmount...");
            const scatterplotD3 = scatterplotD3Ref.current;
            scatterplotD3.clear()
        }
    },[]);// if empty array, useEffect is called after the component did mount (has been created)


    const scatterplotDataRef = useRef(scatterplotData);
    // did update, called each time dependencies change, dispatch remain stable over component cycles
    useEffect(()=>{
        console.log("ScatterplotContainer useEffect with dependency [scatterplotData, xAttribute, yAttribute, scatterplotControllerMethods], called each time any dependancy changes...");

        const handleOnClick = function(itemData){
            console.log("handleOnClick ...")
            if (Array.isArray(itemData)) {
                // Multiple items selected (from brush)
                scatterplotControllerMethods.updateSelectedItems(itemData, 'scatterplot')
            } else if (itemData) {
                // Single item selected (from click)
                scatterplotControllerMethods.updateSelectedItems([itemData], 'scatterplot')
            } else {
                // No items selected (clear selection)
                scatterplotControllerMethods.updateSelectedItems([], 'scatterplot')
            }
        }
        const handleOnMouseEnter = function(itemData){
        }
        const handleOnMouseLeave = function(){
        }

        const controllerMethods={
            handleOnClick,
            handleOnMouseEnter,
            handleOnMouseLeave
        }

        if(scatterplotDataRef.current !== scatterplotData) {
            console.log("ScatterplotContainer useEffect with dependency when scatterplotData changes...");
            // get the current instance of scatterplotD3 from the Ref object...
            const scatterplotD3 = scatterplotD3Ref.current
            // call renderScatterplot of ScatterplotD3...;
            scatterplotD3.renderScatterplot(scatterplotData, xAttribute, yAttribute, controllerMethods);
            scatterplotDataRef.current = scatterplotData;
        }
    },[scatterplotData, xAttribute, yAttribute, scatterplotControllerMethods]);// if dependencies, useEffect is called after each data update, in our case only scatterplotData changes.


    useEffect(()=>{
        console.log("ScatterplotContainer useEffect with dependency [selectedItems]," +
            "called each time selectedItems changes...");
        // get the current instance of scatterplotD3 from the Ref object...
        const scatterplotD3 = scatterplotD3Ref.current
        // call renderScatterplot of ScatterplotD3...;
        scatterplotD3.highlightSelectedItems(selectedItems)
    },[selectedItems])
    
    useEffect(()=>{
        console.log("ScatterplotContainer useEffect with dependency [selectionSource]," +
            "called each time selectionSource changes...");
        // Clear brush if selection comes from parallel coordinates
        if (selectionSource === 'parallel' && scatterplotD3Ref.current) {
            scatterplotD3Ref.current.clearBrush();
        }
    },[selectionSource])
    
    return(
        <div ref={divContainerRef} className="scatterplotDivContainer col2">
        </div>
    )
}

export default ScatterplotContainer;