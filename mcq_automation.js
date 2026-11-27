const { chromium } = require('playwright');
const fs = require('fs');
const csv = require('csv-parser');

(async () => {

    // ============================================
    // READ INPUT CSV
    // ============================================

    const rows = [];

    await new Promise((resolve, reject) => {
        fs.createReadStream('input.csv')
            .pipe(csv())
            .on('data', (row) => rows.push(row))
            .on('end', resolve)
            .on('error', reject);
    });

    console.log(`\nTotal questions found: ${rows.length}\n`);


    // ============================================
    // INITIALIZE EMPTY STATUS CSV
    // ============================================

    fs.writeFileSync(
        'status.csv',
        'question_number,question_name,status\n'
    );


    // ============================================
    // FUNCTION TO UPDATE STATUS CSV
    // ============================================

    function updateStatus(questionNumber, questionName, status) {

        fs.appendFileSync(
            'status.csv',
            `${questionNumber},"${questionName}",${status}\n`
        );

        console.log(
            `Status updated: ${questionNumber} - ${questionName} - ${status}`
        );
    }


    // ============================================
    // CONNECT TO CHROME
    // ============================================

    const browser = await chromium.connectOverCDP(
        'http://127.0.0.1:9222'
    );

    const context = browser.contexts()[0];

    const page = await context.newPage();


    // ============================================
    // PROCESS EACH QUESTION
    // ============================================

    for (let q = 0; q < rows.length; q++) {

        const mcq = rows[q];

        const questionNumber = q + 1;


        console.log(
            '\n========================================'
        );

        console.log(
            `Working on question ${questionNumber}/${rows.length}`
        );

        console.log(
            `Question name: ${mcq.mcq_name}`
        );

        console.log(
            '========================================\n'
        );


        try {

            // ========================================
            // OPEN CREATE MCQ PAGE
            // ========================================

            if (q === 0) {

                // First question
                await page.goto(
                    'https://uplevel.interviewkickstart.com/create_mcq/',
                    {
                        waitUntil: 'domcontentloaded'
                    }
                );

            } else {

                // For every question after the first:
                // We should currently be on /mcqs/

                console.log(
                    'Opening Create new MCQ...'
                );

                await page.locator(
                    'a[href="/create_mcq/"]'
                ).click();

                await page.waitForURL(
                    '**/create_mcq/'
                );

                console.log(
                    'Create new MCQ page opened'
                );
            }


            // ========================================
            // MCQ NAME
            // ========================================

            await page.locator(
                '#id_mcq_name'
            ).fill(
                mcq.mcq_name
            );

            console.log(
                'MCQ name added:',
                mcq.mcq_name
            );


            // ========================================
            // TOPIC
            // ========================================

            await page.locator(
                '#id_ddl_topics_search'
            ).selectOption({
                label: mcq.topic
            });

            console.log(
                'Topic selected:',
                mcq.topic
            );


            // ========================================
            // GENRE
            // ========================================

            const genreDropdown = page.locator(
                '#id_mcq_genre'
            ).locator(
                'xpath=following-sibling::span[contains(@class, "select2")]'
            );

            await genreDropdown.click();

            const genreSearch = page.locator(
                '.select2-container--open .select2-search__field'
            );

            await genreSearch.fill(
                mcq.genre
            );

            await genreSearch.press(
                'Enter'
            );

            console.log(
                'Genre selected:',
                mcq.genre
            );


            // ========================================
            // QUESTION
            // ========================================

            await page.locator(
                '#id_question_editor .ql-editor'
            ).click();

            await page.evaluate((question) => {

                const editor =
                    document.querySelector(
                        '#id_question_editor'
                    );

                const quill =
                    Quill.find(editor);

                quill.setText(question);

            }, mcq.question);

            console.log(
                'Question added:',
                mcq.question
            );


            // ========================================
            // OPEN ADD OPTION POPUP
            // ========================================

            await page.evaluate(() => {
                openAddOptionEditor();
            });

            console.log(
                'Add Option popup opened'
            );

            await page.waitForTimeout(500);


            // ========================================
            // ADD 4 OPTIONS
            // ========================================

            for (let i = 1; i <= 4; i++) {

                const popup =
                    page.locator(
                        '#id_modal_option_editor'
                    );

                const option =
                    mcq[`option_${i}`];

                const explanation =
                    mcq[`explanation_${i}`];


                // ----------------------------------------
                // FILL OPTION
                // ----------------------------------------

                await page.evaluate(
                    (option) => {

                        quillOptionObj.setText(
                            option
                        );

                    },
                    option
                );


                // ----------------------------------------
                // FILL EXPLANATION
                // ----------------------------------------

                await page.evaluate(
                    (explanation) => {

                        quillExplanationObj.setText(
                            explanation
                        );

                    },
                    explanation
                );


                // ----------------------------------------
                // DETERMINE CORRECT ANSWER
                // ----------------------------------------

                const shouldBeCorrect =
                    mcq.correct_answer ===
                    `option_${i}`;


                // ----------------------------------------
                // SET CORRECT ANSWER
                // ----------------------------------------

                await page.evaluate(
                    (shouldBeCorrect) => {

                        const cb =
                            document.querySelector(
                                '#id_cb_correct_option'
                            );

                        if (
                            cb.checked !==
                            shouldBeCorrect
                        ) {
                            cb.click();
                        }

                    },
                    shouldBeCorrect
                );


                console.log(
                    `Option ${i}: ${option} | Correct: ${shouldBeCorrect}`
                );


                // ========================================
                // SAVE OPTION
                // ========================================

                if (i < 4) {

                    // Watch for the popup closing before saving.
                    // It closes and reopens quickly, so polling
                    // for "hidden" can miss it; this latches it.
                    await page.evaluate(() => {
                        const el = document.querySelector(
                            '#id_modal_option_editor'
                        );
                        window.__optionPopupClosed = false;
                        const obs = new MutationObserver(() => {
                            if (
                                !el.classList.contains('show') ||
                                getComputedStyle(el).display === 'none'
                            ) {
                                window.__optionPopupClosed = true;
                                obs.disconnect();
                            }
                        });
                        obs.observe(el, {
                            attributes: true,
                            attributeFilter: ['class', 'style']
                        });
                    });


                    // Save current option
                    // and open next option popup
                    await page.evaluate(() => {
                        saveOptionAndCreate();
                    });


                    // Wait for current popup to close
                    await page.waitForFunction(
                        () => window.__optionPopupClosed === true,
                        null,
                        { polling: 200, timeout: 30000 }
                    );


                    // Wait for next popup to open
                    await page.waitForFunction(
                        () => {
                            const el = document.querySelector(
                                '#id_modal_option_editor'
                            );
                            return el &&
                                el.classList.contains('show') &&
                                getComputedStyle(el).display !== 'none';
                        },
                        null,
                        { polling: 200, timeout: 30000 }
                    );

                    // Let the popup finish its opening animation.
                    // A save fired mid-animation can leave it stuck open.
                    await page.waitForTimeout(500);


                    console.log(
                        `Ready for Option ${i + 1}`
                    );

                } else {

                    // ------------------------------------
                    // SAVE OPTION 4
                    // ------------------------------------

                    await page.evaluate(() => {
                        saveOption();
                    });

                    // Wait for the option popup to close,
                    // otherwise it blocks the main Save button.
                    await popup.waitFor({
                        state: 'hidden'
                    });

                    console.log(
                        'All 4 options saved'
                    );


                    // ------------------------------------
                    // SAVE COMPLETE MCQ
                    // ------------------------------------

                    await page.locator(
                        '#id_btn_mcq_save'
                    ).click();

                    console.log(
                        'MCQ saved successfully'
                    );


                    // Wait until website reaches /mcqs/
                    await page.waitForURL(
                        '**/mcqs/'
                    );

                    console.log(
                        'Returned to MCQs page'
                    );
                }
            }


            // ========================================
            // UPDATE STATUS IMMEDIATELY
            // ========================================

            updateStatus(
                questionNumber,
                mcq.mcq_name,
                'Completed'
            );


            console.log(
                `Question ${questionNumber}/${rows.length} completed`
            );


        } catch (error) {

            // ========================================
            // UPDATE STATUS AS FAILED
            // ========================================

            updateStatus(
                questionNumber,
                mcq.mcq_name,
                'Failed'
            );


            console.error(
                `\nQuestion ${questionNumber}/${rows.length} FAILED`
            );

            console.error(
                `Question: ${mcq.mcq_name}`
            );

            console.error(error);


            // Stop processing further questions
            break;
        }
    }


    // ============================================
    // FINAL SUMMARY
    // ============================================

    const statusContent =
        fs.readFileSync(
            'status.csv',
            'utf8'
        );

    const completedCount =
        (
            statusContent.match(
                /,Completed\n/g
            ) || []
        ).length;

    const failedCount =
        (
            statusContent.match(
                /,Failed\n/g
            ) || []
        ).length;

    const remainingCount =
        rows.length -
        completedCount -
        failedCount;


    console.log(
        '\n========================================'
    );

    console.log(
        'FINAL SUMMARY'
    );

    console.log(
        '========================================'
    );

    console.log(
        `Total questions : ${rows.length}`
    );

    console.log(
        `Completed       : ${completedCount}`
    );

    console.log(
        `Failed          : ${failedCount}`
    );

    console.log(
        `Remaining       : ${remainingCount}`
    );


    if (
        completedCount === rows.length
    ) {

        console.log(
            '\nALL QUESTIONS COMPLETED'
        );

    } else {

        console.log(
            '\nSome questions were not completed.'
        );

        console.log(
            'Check status.csv for details.'
        );
    }


    console.log(
        '========================================\n'
    );

    // End the script (leaves Chrome open) instead of
    // sitting connected to Chrome after the summary.
    process.exit(0);

})();