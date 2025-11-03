import * as d3 from 'd3';

class ParallelCoordinatesD3 {
    margin = { top: 40, right: 80, bottom: 100, left: 80 };
    size;
    height;
    width;
    matSvg;
    // Use viridis color scale for better perceptual properties
    colorScale = d3.scaleSequential(d3.interpolateViridis);
    dimensions = [
        'price', 'area', 'bedrooms', 'bathrooms', 'stories', 'mainroad', 
        'guestroom', 'basement', 'hotwaterheating', 'airconditioning', 
        'parking', 'prefarea', 'furnishingstatus'
    ];
    dimensionLabels = {
        'price': 'Price ($)',
        'area': 'Area (sqft)',
        'bedrooms': 'Bedrooms',
        'bathrooms': 'Bathrooms',
        'stories': 'Stories',
        'mainroad': 'Main Road',
        'guestroom': 'Guest Room',
        'basement': 'Basement',
        'hotwaterheating': 'Hot Water Heating',
        'airconditioning': 'Air Conditioning',
        'parking': 'Parking Spots',
        'prefarea': 'Preferred Area',
        'furnishingstatus': 'Furnishing Status'
    };
    y = {};
    x;
    defaultOpacity = 0.2;  // Lower default opacity for better visibility
    highlightOpacity = 1.0;  // Full opacity for highlighted lines
    dimmedOpacity = 0.05;  // Very dim for unselected when there's a selection
    defaultLineWidth = 1.2;  // Thinner lines for performance
    highlightLineWidth = 4.5;  // Thicker lines for selection visibility
    transitionDuration = 50; // Very fast transitions for better performance
    maxVisibleLines = 1000; // Maximum number of lines to render at once
    sampleRate = 1; // Will be adjusted based on data size
    line;
    axes = {};
    linesGroup; // Group for all parallel coordinate lines
    activeData = []; // Keep track of currently rendered data
    brushes = {}; // Store brushes for each dimension
    brushExtents = {}; // Store brush extents for each dimension
    allData = []; // Store all data before filtering
    controllerMethods = null; // Store controller methods for callbacks
    hadBrushes = false; // Track if we had brushes in the previous state

    constructor(el) {
        this.el = el;
        // Initialize tooltip div
        this.tooltip = d3.select("body").append("div")
            .attr("class", "parallel-tooltip")
            .style("opacity", 0)
            .style("position", "absolute")
            .style("background-color", "white")
            .style("border", "1px solid #ddd")
            .style("border-radius", "4px")
            .style("padding", "8px")
            .style("font-size", "12px")
            .style("pointer-events", "none")
            .style("box-shadow", "0 2px 4px rgba(0,0,0,0.1)");
    }

    create = function(config) {
        this.size = { width: config.size.width, height: config.size.height };
        this.width = this.size.width - this.margin.left - this.margin.right;
        this.height = this.size.height - this.margin.top - this.margin.bottom;

        // Initialize SVG
        const svg = d3.select(this.el)
            .append("svg")
            .attr("width", this.width + this.margin.left + this.margin.right)
            .attr("height", this.height + this.margin.top + this.margin.bottom)
            .style("background", "#ffffff");

        // Add a clip path to prevent lines from exceeding the plot area
        svg.append("defs")
            .append("clipPath")
            .attr("id", "plot-area")
            .append("rect")
            .attr("width", this.width)
            .attr("height", this.height);

        // Create main group with transform
        this.matSvg = svg.append("g")
            .attr("transform", "translate(" + this.margin.left + "," + this.margin.top + ")");

        // Add background rectangle
        this.matSvg.append("rect")
            .attr("width", this.width)
            .attr("height", this.height)
            .attr("fill", "#f8f9fa")
            .attr("rx", 8)
            .attr("ry", 8);

        // Create group for lines with clip-path
        this.linesGroup = this.matSvg.append("g")
            .attr("clip-path", "url(#plot-area)")
            .attr("class", "lines-group");

        // Initialize scales for each dimension
        this.x = d3.scalePoint()
            .domain(this.dimensions)
            .range([0, this.width]);

        // Initialize the line generator with straight lines for better performance
        this.line = d3.line()
            .defined(d => !isNaN(d[1]));
    }

    updateScales(data) {
        // Update scales for each dimension
        this.dimensions.forEach(dimension => {
            // Check the type of dimension
            const isCategorical = ['mainroad', 'guestroom', 'basement', 'hotwaterheating', 
                                 'airconditioning', 'prefarea'].includes(dimension);
            const isFurnishing = dimension === 'furnishingstatus';
            
            if (isCategorical) {
                // Binary categorical values (yes/no)
                this.y[dimension] = d3.scalePoint()
                    .domain(['yes', 'no'])
                    .range([this.height, 0])
                    .padding(0.5);
            } else if (isFurnishing) {
                // Furnishing status has three possible values
                this.y[dimension] = d3.scalePoint()
                    .domain(['furnished', 'semi-furnished', 'unfurnished'])
                    .range([this.height, 0])
                    .padding(0.5);
            } else {
                // Use linear scale for numerical dimensions
                const extent = d3.extent(data, d => {
                    const value = parseFloat(d[dimension]);
                    return isNaN(value) ? 0 : value;
                });
                this.y[dimension] = d3.scaleLinear()
                    .domain([0, extent[1] * 1.05]) // Add 5% padding to the max value
                    .range([this.height, 0]);
            }
        });
    }

    drawAxes() {
        // Draw axes with enhanced styling
        this.dimensions.forEach(dimension => {
            const axis = this.matSvg.selectAll(".axis-" + dimension)
                .data([null]);

            const axisEnter = axis.enter()
                .append("g")
                .attr("class", "axis axis-" + dimension)
                .attr("transform", "translate(" + this.x(dimension) + ",0)");

            const axisGroup = axis.merge(axisEnter);

            // Check if the dimension uses a linear scale
            const isLinearScale = this.y[dimension].ticks !== undefined;

            // Add brush background rectangle for visibility
            const brushBg = axisGroup.selectAll(".brush-background")
                .data([null]);
            
            brushBg.enter()
                .append("rect")
                .merge(brushBg)
                .attr("class", "brush-background")
                .attr("x", -20)
                .attr("y", 0)
                .attr("width", 40)
                .attr("height", this.height)
                .attr("fill", "#f0f0f0")
                .attr("fill-opacity", 0.3)
                .attr("rx", 4);

            // Add subtle grid lines only for numerical dimensions
            if (isLinearScale) {
                const gridLines = axisGroup.selectAll(".grid-line")
                    .data(this.y[dimension].ticks(5));

                gridLines.enter()
                    .append("line")
                    .merge(gridLines)
                    .attr("class", "grid-line")
                    .attr("x1", -5)
                    .attr("x2", 5)
                    .attr("y1", d => this.y[dimension](d))
                    .attr("y2", d => this.y[dimension](d))
                    .attr("stroke", "#e9ecef")
                    .attr("stroke-width", 1);
            } else {
                // For categorical scales, draw lines at each category position
                const domain = this.y[dimension].domain();
                const gridLines = axisGroup.selectAll(".grid-line")
                    .data(domain);

                gridLines.enter()
                    .append("line")
                    .merge(gridLines)
                    .attr("class", "grid-line")
                    .attr("x1", -5)
                    .attr("x2", 5)
                    .attr("y1", d => this.y[dimension](d))
                    .attr("y2", d => this.y[dimension](d))
                    .attr("stroke", "#e9ecef")
                    .attr("stroke-width", 1);
            }

            // Format values based on the dimension with enhanced formatting
            let tickFormat;
            if (dimension === 'price') {
                tickFormat = d => '$' + d3.format(',.0f')(d);
            } else if (dimension === 'area') {
                tickFormat = d => d3.format(',.0f')(d) + ' sqft';
            } else if (isLinearScale) {
                tickFormat = d => d3.format('.1f')(d);
            } else {
                tickFormat = d => d; // For categorical values, use as is
            }

            // Create axis with appropriate configuration
            const axisCreator = d3.axisLeft(this.y[dimension])
                .tickFormat(tickFormat);

            // Add ticks only for linear scales
            if (isLinearScale) {
                axisCreator.ticks(5);
            }

            // Update axis with better styling
            axisGroup.transition()
                .duration(this.transitionDuration)
                .call(axisCreator)
                .call(g => g.select(".domain")
                    .attr("stroke", "#495057")
                    .attr("stroke-width", 1.5));

            // Add or update axis label with enhanced styling
            const label = axisGroup.selectAll(".axis-label")
                .data([dimension]);

            label.enter()
                .append("text")
                .merge(label)
                .attr("class", "axis-label")
                .attr("y", -15)
                .attr("text-anchor", "middle")
                .text(d => this.dimensionLabels[d] || d)
                .style("font-size", "13px")
                .style("font-weight", "600")
                .style("fill", "#212529")
                .style("font-family", "'Helvetica Neue', Arial, sans-serif");

            // Enhanced tick label styling
            axisGroup.selectAll(".tick text")
                .attr("transform", "rotate(-35)")
                .style("text-anchor", "end")
                .attr("dx", "-.6em")
                .attr("dy", ".15em")
                .style("font-size", "11px")
                .style("fill", "#495057")
                .style("font-family", "'Helvetica Neue', Arial, sans-serif");

            // Update axis title with better positioning and rotation
            // const isCategorical = ['mainroad', 'guestroom', 'basement', 'hotwaterheating', 
                                //  'airconditioning', 'prefarea', 'furnishing'].includes(dimension);

            axisGroup.selectAll(".axis-label")
                .attr("transform", "translate(0," + (this.height + 90) + ") rotate(-30)")
                .style("text-anchor", "start")
                .style("font-weight", "bold")
                .style("font-size", "12px")
                .text(d => this.dimensionLabels[d]);

            // Add brush to each axis
            this.addBrush(axisGroup, dimension);
        });
    }

    addBrush(axisGroup, dimension) {
        // Store current brush extent before removing
        const savedExtent = this.brushExtents[dimension];

        // Capture dimension in closure for event handlers
        const currentDim = dimension;

        // Flag to prevent event processing during programmatic moves
        let isRestoringExtent = false;

        // Create brush for this dimension or recreate it with new event handlers
        this.brushes[dimension] = d3.brushY()
            .extent([[-20, 0], [20, this.height]]);

        // Brush event handlers
        const axisBrushStart = (event) => {
            // Ignore programmatic moves
            if (isRestoringExtent) return;
        };

        const axisBrushed = (event) => {
            // Ignore programmatic moves
            if (isRestoringExtent || !event || !event.selection) return;
            
            const selection = event.selection;
            
            // Check if extent actually changed to prevent unnecessary updates
            const oldExtent = this.brushExtents[currentDim];
            if (oldExtent && 
                Math.abs(oldExtent[0] - selection[0]) < 0.1 && 
                Math.abs(oldExtent[1] - selection[1]) < 0.1) {
                return; // No significant change
            }
            
            this.brushExtents[currentDim] = selection;
            
            // Apply filters visually in real-time (no scatterplot update)
            this.applyBrushFilters(false);
        };

        const axisBrushEnd = (event) => {
            // Ignore programmatic moves
            if (isRestoringExtent) return;
            
            if (!event || !event.selection) {
                // Brush was cleared
                delete this.brushExtents[currentDim];
                // Update scatterplot when brush ends
                this.applyBrushFilters(true);
            } else {
                // Brush ended with a selection, update scatterplot
                this.applyBrushFilters(true);
            }
        };

        // Attach event handlers to the brush before applying it
        this.brushes[dimension]
            .on("start", axisBrushStart)
            .on("brush", axisBrushed)
            .on("end", axisBrushEnd);

        // Remove any existing brush group
        axisGroup.selectAll(".axis-brush").remove();

        // Create new brush group
        const brushGroup = axisGroup.append("g")
            .attr("class", "axis-brush");

        // Apply the brush with attached event handlers
        brushGroup.call(this.brushes[dimension]);

        // Restore the saved brush extent if it exists
        if (savedExtent) {
            isRestoringExtent = true;
            brushGroup.call(this.brushes[dimension].move, savedExtent);
            isRestoringExtent = false;
        }
    }

    applyBrushFilters(updateScatterplot = true) {
        // Check if we have active brushes
        const hasActiveBrushes = Object.keys(this.brushExtents).length > 0;
        
        // Start with all data
        let filteredData = this.allData;

        // Apply each brush filter
        if (hasActiveBrushes) {
            Object.keys(this.brushExtents).forEach(dimension => {
                const extent = this.brushExtents[dimension];
                const yScale = this.y[dimension];

                filteredData = filteredData.filter(d => {
                    const value = d[dimension];
                    let yPos;

                    // Get the y position based on the scale type
                    if (yScale.bandwidth) {
                        // Point scale (categorical)
                        yPos = yScale(value);
                    } else {
                        // Linear scale (numerical)
                        const numValue = parseFloat(value);
                        yPos = yScale(isNaN(numValue) ? 0 : numValue);
                    }

                    // Check if the y position is within the brush extent
                    return yPos >= extent[0] && yPos <= extent[1];
                });
            });
        }

        // Update the visualization with filtered data (always fast, no React re-render)
        this.updateLinesVisually(filteredData);

        // Update scatterplot selection only when requested (at brush end)
        if (updateScatterplot && this.controllerMethods && this.controllerMethods.updateSelectedItems) {
            if (hasActiveBrushes) {
                // There are active brushes, update with filtered data
                this.controllerMethods.updateSelectedItems(filteredData);
            } else if (this.hadBrushes) {
                // No brushes now but we had them before, clear selection
                this.controllerMethods.updateSelectedItems([]);
                this.hadBrushes = false;
            }
        }
        
        // Track if we have brushes for next time
        if (hasActiveBrushes) {
            this.hadBrushes = true;
        }
    }

    updateLinesVisually(data) {
        // Calculate sample rate based on data size
        this.sampleRate = Math.max(1, Math.floor(data.length / this.maxVisibleLines));
        const sampledData = data.filter((_, i) => i % this.sampleRate === 0);
        this.activeData = sampledData;

        // Update lines efficiently without triggering React updates
        const lines = this.linesGroup.selectAll(".parallel-line")
            .data(sampledData, d => d.index);

        // Enter new lines
        const linesEnter = lines.enter()
            .append("path")
            .attr("class", "parallel-line")
            .attr("fill", "none")
            .style("vector-effect", "non-scaling-stroke")
            .style("pointer-events", "stroke")
            .style("cursor", "pointer")
            .style("stroke-width", this.defaultLineWidth)
            .style("opacity", this.defaultOpacity)
            .attr("stroke", d => this.colorScale(d.price));

        // Merge and update (no transition for performance)
        linesEnter.merge(lines)
            .attr("d", d => this.path(d));

        // Remove old lines
        lines.exit().remove();
    }

    updateLines(data) {
        // Calculate sample rate based on data size
        this.sampleRate = Math.max(1, Math.floor(data.length / this.maxVisibleLines));
        const sampledData = data.filter((_, i) => i % this.sampleRate === 0);
        this.activeData = sampledData;

        // Update lines
        const lines = this.linesGroup.selectAll(".parallel-line")
            .data(sampledData, d => d.index);

        // Enter new lines
        const linesEnter = lines.enter()
            .append("path")
            .attr("class", "parallel-line")
            .attr("fill", "none")
            .style("vector-effect", "non-scaling-stroke")
            .style("pointer-events", "stroke")
            .style("cursor", "pointer")
            .style("stroke-width", this.defaultLineWidth)
            .style("opacity", this.defaultOpacity)
            .attr("stroke", d => this.colorScale(d.price));

        // Merge and update
        linesEnter.merge(lines)
            .transition()
            .duration(this.transitionDuration)
            .attr("d", d => this.path(d));

        // Remove old lines
        lines.exit().remove();
    }

    clearAllBrushes() {
        // Clear brush extents
        this.brushExtents = {};
        
        // Reset the flag since we're clearing all brushes
        this.hadBrushes = false;
        
        // Clear visual brushes from all axes
        this.dimensions.forEach(dimension => {
            const axisGroup = this.matSvg.select(".axis-" + dimension);
            const brushGroup = axisGroup.select(".axis-brush");
            if (!brushGroup.empty() && this.brushes[dimension]) {
                brushGroup.call(this.brushes[dimension].move, null);
            }
        });
    }

    path(d) {
        return this.line(this.dimensions.map(dimension => {
            let value = d[dimension];
            if (['price', 'area', 'bedrooms', 'bathrooms', 'stories', 'parking'].includes(dimension)) {
                value = parseFloat(value);
                if (isNaN(value)) value = 0;
            }
            return [this.x(dimension), this.y[dimension](value)];
        }));
    }

    renderParallelCoordinates = function(data, selectedItems, selectionSource, controllerMethods) {
        // Store all data for filtering
        this.allData = data;
        
        // Store controller methods for brush callbacks
        this.controllerMethods = controllerMethods;

        // Update scales with new data
        this.updateScales(data);
        
        // Update color scale domain based on price values
        const priceExtent = d3.extent(data, d => parseFloat(d.price));
        this.colorScale.domain(priceExtent);

        // Check if selectedItems exists and has items coming from scatterplot
        const hasExternalSelection = selectedItems && selectedItems.length > 0 && selectionSource === 'scatterplot';
        
        // If there's a selection from scatterplot, clear all brushes
        if (hasExternalSelection) {
            this.clearAllBrushes();
        }

        // Draw or update axes (this will also add brushes)
        this.drawAxes();

        // Determine what data to render
        let dataToRender = data;
        
        // Only apply brush filters if there are active brushes AND no external selection
        if (!hasExternalSelection && Object.keys(this.brushExtents).length > 0) {
            // Apply brush filters
            dataToRender = data;
            Object.keys(this.brushExtents).forEach(dimension => {
                const extent = this.brushExtents[dimension];
                const yScale = this.y[dimension];

                dataToRender = dataToRender.filter(d => {
                    const value = d[dimension];
                    let yPos;

                    if (yScale.bandwidth) {
                        yPos = yScale(value);
                    } else {
                        const numValue = parseFloat(value);
                        yPos = yScale(isNaN(numValue) ? 0 : numValue);
                    }

                    return yPos >= extent[0] && yPos <= extent[1];
                });
            });
        }

        // Calculate sample rate based on data size
        this.sampleRate = Math.max(1, Math.floor(dataToRender.length / this.maxVisibleLines));
        const sampledData = dataToRender.filter((_, i) => i % this.sampleRate === 0);
        this.activeData = sampledData;

        // Create or update lines using efficient data binding
        const lines = this.linesGroup.selectAll(".parallel-line")
            .data(sampledData, d => d.index);

        // Enter new lines
        const linesEnter = lines.enter()
            .append("path")
            .attr("class", "parallel-line")
            .attr("fill", "none")
            .style("vector-effect", "non-scaling-stroke")
            .style("pointer-events", "stroke")
            .style("cursor", "pointer")
            .style("stroke-width", this.defaultLineWidth)
            .style("opacity", this.defaultOpacity)
            .attr("stroke", d => this.colorScale(d.price));

        // Handle mouse interactions
        const handleMouseOver = (event, d) => {
            const hasSelection = selectedItems && selectedItems.length > 0;
            
            // Update both opacity and stroke-width, respecting selection state
            this.linesGroup.selectAll(".parallel-line")
                .style("opacity", p => {
                    if (p === d) return this.highlightOpacity; // Hovered line full opacity
                    if (hasSelection) {
                        const isSelected = selectedItems.some(item => item.index === p.index);
                        return isSelected ? this.highlightOpacity : 0.02; // Keep selected visible, dim unselected more
                    }
                    return 0.1; // No selection, dim non-hovered lines
                })
                .style("stroke-width", p => {
                    // Keep stroke-width for selected items even during hover
                    if (hasSelection) {
                        const isSelected = selectedItems.some(item => item.index === p.index);
                        return isSelected ? this.highlightLineWidth : this.defaultLineWidth;
                    }
                    return this.defaultLineWidth;
                });

            // Show tooltip
            const tooltipContent = this.dimensions
                .map(dim => `${this.dimensionLabels[dim]}: ${d[dim]}`)
                .join("<br>");
            
            this.tooltip
                .html(tooltipContent)
                .style("left", (event.pageX + 10) + "px")
                .style("top", (event.pageY - 10) + "px")
                .style("opacity", 0.9);
        };

        const handleMouseOut = () => {
            // Restore all lines to their selection state
            const hasSelection = selectedItems && selectedItems.length > 0;
            this.linesGroup.selectAll(".parallel-line")
                .style("opacity", d => {
                    if (!hasSelection) return this.defaultOpacity;
                    const isSelected = selectedItems.some(item => item.index === d.index);
                    return isSelected ? this.highlightOpacity : this.dimmedOpacity;
                })
                .style("stroke-width", d => {
                    if (!hasSelection) return this.defaultLineWidth;
                    const isSelected = selectedItems.some(item => item.index === d.index);
                    return isSelected ? this.highlightLineWidth : this.defaultLineWidth;
                });

            // Hide tooltip
            this.tooltip.style("opacity", 0);
        };

        const handleClick = (event, d) => {
            // Check if Ctrl (Windows/Linux) or Cmd (Mac) key is pressed
            const ctrlKey = event.ctrlKey || event.metaKey;
            
            if (controllerMethods && controllerMethods.handleLineClick) {
                controllerMethods.handleLineClick(d, ctrlKey);
            }
        };

        // Add mouse events to new lines only (existing lines already have them)
        linesEnter
            .on("mouseover", handleMouseOver)
            .on("mouseout", handleMouseOut)
            .on("click", handleClick);

        // Update all lines (new and existing)
        const allLines = linesEnter.merge(lines);
        
        // Re-attach event handlers to all lines to ensure they have current closure variables
        allLines
            .on("mouseover", handleMouseOver)
            .on("mouseout", handleMouseOut)
            .on("click", handleClick);
        
        // Check if we have any selected items
        const hasSelection = selectedItems && selectedItems.length > 0;
        
        allLines
            .attr("d", d => this.path(d))
            .style("opacity", d => {
                if (!hasSelection) return this.defaultOpacity;
                const isSelected = selectedItems.some(item => item.index === d.index);
                return isSelected ? this.highlightOpacity : this.dimmedOpacity;
            })
            .style("stroke-width", d => {
                if (!hasSelection) return this.defaultLineWidth;
                const isSelected = selectedItems.some(item => item.index === d.index);
                return isSelected ? this.highlightLineWidth : this.defaultLineWidth;
            });

        // Reorder lines so selected ones are on top
        if (hasSelection) {
            allLines.each(function(d) {
                const isSelected = selectedItems.some(item => item.index === d.index);
                if (isSelected) {
                    this.parentNode.appendChild(this);
                }
            });
        }

        // Remove old lines
        lines.exit().remove();
    }

    clear = function() {
        // Remove all SVG elements
        d3.select(this.el).selectAll("*").remove();
        
        // Remove tooltip
        if (this.tooltip) {
            this.tooltip.remove();
        }
        
        // Clear data cache
        this.activeData = [];
    }
}

export default ParallelCoordinatesD3;