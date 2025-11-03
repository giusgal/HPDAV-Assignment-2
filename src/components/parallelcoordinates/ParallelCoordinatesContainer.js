import React, { useEffect, useRef } from 'react';
import ParallelCoordinatesD3 from './ParallelCoordinates-d3';
import './ParallelCoordinates.css';
import { visualizationConfig } from '../visualizationConfig';

function ParallelCoordinatesContainer({ data, selectedItems, selectionSource, parallelCoordinatesControllerMethods }) {
    const visEl = useRef(null);
    const vis = useRef(null);

    useEffect(() => {
        // Initialize visualization
        vis.current = new ParallelCoordinatesD3(visEl.current);
        vis.current.create({
            size: {
                width: visualizationConfig.parallelCoordinates.width,
                height: visualizationConfig.parallelCoordinates.height
            }
        });

        // Cleanup on unmount
        return () => {
            if (vis.current) {
                vis.current.clear();
            }
        };
    }, []);

    useEffect(() => {
        if (!vis.current || !data) return;
        
        const handleLineClick = function(lineData, ctrlKey) {
            console.log("handleLineClick in parallel coordinates...", lineData, "ctrlKey:", ctrlKey);
            
            if (!lineData) {
                // Clear selection
                parallelCoordinatesControllerMethods.updateSelectedItems([], 'parallel');
            } else if (Array.isArray(lineData)) {
                // Multiple items selected
                parallelCoordinatesControllerMethods.updateSelectedItems(lineData, 'parallel');
            } else {
                // Single item selected
                if (ctrlKey && selectedItems && selectedItems.length > 0) {
                    // Add to existing selection
                    const isAlreadySelected = selectedItems.some(item => item.index === lineData.index);
                    if (isAlreadySelected) {
                        // Remove from selection
                        const newSelection = selectedItems.filter(item => item.index !== lineData.index);
                        parallelCoordinatesControllerMethods.updateSelectedItems(newSelection, 'parallel');
                    } else {
                        // Add to selection
                        parallelCoordinatesControllerMethods.updateSelectedItems([...selectedItems, lineData], 'parallel');
                    }
                } else {
                    // Replace selection
                    parallelCoordinatesControllerMethods.updateSelectedItems([lineData], 'parallel');
                }
            }
        };

        const controllerMethods = {
            handleLineClick,
            updateSelectedItems: (items) => {
                parallelCoordinatesControllerMethods.updateSelectedItems(items, 'parallel');
            }
        };

        vis.current.renderParallelCoordinates(data, selectedItems, selectionSource, controllerMethods);
    }, [data, selectedItems, selectionSource, parallelCoordinatesControllerMethods]);

    return (
        <div ref={visEl}></div>
    );
}

export default ParallelCoordinatesContainer;